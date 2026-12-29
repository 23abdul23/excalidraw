import { randomId } from "@excalidraw/common";
import {
  orderByFractionalIndex,
  syncInvalidIndices,
} from "@excalidraw/element";

import type {
  ExcalidrawElement,
  OrderedExcalidrawElement,
} from "@excalidraw/element/types";

import { logError } from "../errors";

import type { SQLiteDatabase } from "expo-sqlite";

export type Database = Pick<
  SQLiteDatabase,
  "execAsync" | "runAsync" | "getAllAsync" | "withTransactionAsync"
>;

/** An element as it was saved: maybe of a type or a version the app doesn't
 * know. */
export type StoredElement = { readonly [key: string]: unknown };

export type StoredFile = { mimeType: string; bytes: Uint8Array };

/** B01: a library item as the website stores it (`LibraryItem`), with
 * whatever else it has */
export type LibraryItem = {
  readonly id: string;
  readonly elements: readonly StoredElement[];
  readonly [key: string]: unknown;
};

/** a document of another app that a note can be saved back to */
export type FileLink = { uri: string; name: string };

const SAVE_FILE =
  "INSERT OR IGNORE INTO files (id, mimeType, createdAt, bytes) VALUES (?, ?, ?, ?)";

/** where the page is in the drawing; it has no height, as it grows */
export type NotePage = { x: number; y: number; width: number };

/** the appState of a note; only keys of the website's appState */
export type NoteAppState = { viewBackgroundColor?: string };

/** Never keeps a note from opening: what isn't a JSON object is no appState. */
const parseAppState = (stored: string | null): NoteAppState => {
  try {
    const parsed = JSON.parse(stored ?? "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
};

export type NoteInfo = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  /** in the bin since; 0 if it is, but the date isn't known */
  deletedAt: number | null;
};

const BIN_TIME = 30 * 24 * 60 * 60 * 1000;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY, title TEXT NOT NULL,
    createdAt INTEGER NOT NULL, updatedAt INTEGER NOT NULL,
    deletedAt INTEGER, -- in the bin since; the row is never removed
    page TEXT NOT NULL, view TEXT, appState TEXT
  ) STRICT;

  CREATE TABLE IF NOT EXISTS elements (
    noteId TEXT NOT NULL REFERENCES notes(id), id TEXT NOT NULL,
    version INTEGER NOT NULL, versionNonce INTEGER NOT NULL,
    isDeleted INTEGER NOT NULL, -- these rows are never removed
    data TEXT NOT NULL, -- the element as JSON
    PRIMARY KEY (noteId, id)
  ) STRICT, WITHOUT ROWID;

  CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY, mimeType TEXT NOT NULL,
    createdAt INTEGER NOT NULL, bytes BLOB NOT NULL
  ) STRICT;

  -- the app's preferences on this device, as JSON values
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY, value TEXT NOT NULL
  ) STRICT;

  -- B01: the personal library, in its order; each item as the website's
  -- LibraryItem JSON, kept as it is
  CREATE TABLE IF NOT EXISTS library (
    position INTEGER PRIMARY KEY, item TEXT NOT NULL
  ) STRICT;

  -- E02: the file a note was opened from or saved to, to save back to it
  CREATE TABLE IF NOT EXISTS noteFiles (
    noteId TEXT PRIMARY KEY REFERENCES notes(id),
    uri TEXT NOT NULL, name TEXT NOT NULL
  ) STRICT;
`;

/** Notes that aren't in the bin for too long. Takes `getBinLimit()`. A note
 * binned before it was made was binned while the clock was wrong. */
const IS_AVAILABLE =
  "(deletedAt IS NULL OR deletedAt > ? OR deletedAt < createdAt)";
const getBinLimit = () => Date.now() - BIN_TIME;

/** One statement for any number of elements. Of two versions of an element,
 * the one that wins in `reconcileElements` (packages/excalidraw/data) stays. */
const SAVE_ELEMENTS = `
  INSERT INTO elements (noteId, id, version, versionNonce, isDeleted, data)
  SELECT ?, value ->> 0, value ->> 1, value ->> 2, value ->> 3, value ->> 4
  FROM json_each(?) WHERE true
  ON CONFLICT DO UPDATE SET
    version = excluded.version, versionNonce = excluded.versionNonce,
    isDeleted = excluded.isDeleted, data = excluded.data
  WHERE excluded.version > version
    OR (excluded.version = version AND excluded.versionNonce < versionNonce)`;

// (CROSS JOIN keeps this order; the other one took 24 s for 2,000 elements)
const GET_OUTVOTED = `
  SELECT elements.id FROM json_each(?) AS new
  CROSS JOIN elements ON noteId = ? AND elements.id = new.value ->> 0
  WHERE version <> new.value ->> 1 OR versionNonce <> new.value ->> 2
    OR data <> new.value ->> 4`;

const toRows = (elements: readonly StoredElement[]) =>
  JSON.stringify(
    elements.map((element) => [
      element.id,
      // old files can lack these; defaults as in `restoreElements`
      element.version || 1,
      element.versionNonce ?? 0,
      element.isDeleted ? 1 : 0,
      JSON.stringify(element),
    ]),
  );

/**
 * The elements of a file, unchanged except for what the database needs: an id
 * of their own, and an index that keeps their order.
 */
const prepareElements = (elements: readonly StoredElement[]) => {
  const ids = new Set<unknown>();
  const keys = elements.map(({ id, index }) => {
    const isUsable = typeof id === "string" && id && !ids.has(id);
    const key = { id: isUsable ? id : randomId(), index };
    ids.add(key.id);
    return key;
  });
  syncInvalidIndices(keys as unknown as ExcalidrawElement[]);
  return elements.map((element, i) => {
    const { id, index } = keys[i];
    return element.id === id && element.index === index
      ? element
      : { ...element, id, index };
  });
};

/**
 * Notes in a SQLite database. To be called once per database: the calls wait
 * for each other, because a query sent during a transaction would become part
 * of it. All of them reject if they fail, and have changed nothing then.
 */
export const openNotes = async (db: Database) => {
  let last: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
    const result = last.then(task);
    last = result.catch(() => {});
    return result;
  };

  const changeNote = async (
    id: string,
    change: string,
    ...values: (string | number)[]
  ) => {
    const { changes } = await db.runAsync(
      `UPDATE notes SET ${change} WHERE id = ? AND ${IS_AVAILABLE}`,
      [...values, id, getBinLimit()],
    );
    if (!changes) {
      throw new Error(`There is no note ${id}`);
    }
  };

  /** Removes the content of notes that were in the bin for too long. */
  const emptyBin = async () => {
    await db.runAsync(
      "UPDATE notes SET deletedAt = ? WHERE deletedAt < createdAt",
      [Date.now()],
    );
    // Not by the clock alone, which could be wrong today: something must have
    // been changed since the 30 days were over.
    // shortcut: two wrong clocks still empty the bin early. One that is far
    // ahead during a change and at the next start; and one that was behind when
    // binning, but later than every change: it takes that time off the 30 days.
    // Ask a time server if that ever happens.
    const expired = `noteId IN (
      SELECT id FROM notes WHERE NOT ${IS_AVAILABLE}
      AND deletedAt + ${BIN_TIME} < (SELECT max(updatedAt) FROM notes))`;
    await db.runAsync(
      `DELETE FROM elements WHERE NOT isDeleted AND ${expired}`,
      [getBinLimit()],
    );
    await db.runAsync(
      `UPDATE elements SET data = json_object('id', id, 'version', version,
        'versionNonce', versionNonce, 'isDeleted', json('true'))
      WHERE data ->> 'type' IS NOT NULL AND ${expired}`,
      [getBinLimit()],
    );
  };

  await db.execAsync(
    "PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON;",
  );
  await db.withTransactionAsync(() => db.execAsync(SCHEMA));
  try {
    await db.withTransactionAsync(emptyBin);
  } catch (error) {
    // such as a full disk: no reason to keep the notes closed
    logError(error);
  }

  return {
    /** the last changed first, including those in the bin */
    listNotes: () =>
      enqueue(() =>
        db.getAllAsync<NoteInfo>(
          `SELECT id, title, createdAt, updatedAt, deletedAt FROM notes
          WHERE ${IS_AVAILABLE} ORDER BY updatedAt DESC`,
          [getBinLimit()],
        ),
      ),

    /**
     * A new note, empty or with the elements of a file, its images (stored
     * as `saveFile` does) and the file to save back to. Resolves to its id.
     */
    createNote: async (
      title: string,
      page: NotePage,
      elements: readonly StoredElement[] = [],
      files: readonly [string, StoredFile][] = [],
      fileLink: FileLink | null = null,
      appState: NoteAppState = {},
    ) => {
      const id = randomId();
      const rows = toRows(prepareElements(elements));
      await enqueue(() =>
        db.withTransactionAsync(async () => {
          const now = Date.now();
          await db.runAsync(
            "INSERT INTO notes (id, title, createdAt, updatedAt, page, appState) VALUES (?, ?, ?, ?, ?, ?)",
            [
              id,
              title,
              now,
              now,
              JSON.stringify(page),
              JSON.stringify(appState),
            ],
          );
          for (const [fileId, { mimeType, bytes }] of files) {
            await db.runAsync(SAVE_FILE, [fileId, mimeType, now, bytes]);
          }
          await db.runAsync(SAVE_ELEMENTS, [id, rows]);
          if (fileLink) {
            await db.runAsync(
              "INSERT INTO noteFiles (noteId, uri, name) VALUES (?, ?, ?)",
              [id, fileLink.uri, fileLink.name],
            );
          }
        }),
      );
      return id;
    },

    /** The note with its elements, bottom to top, without the deleted ones. */
    openNote: (id: string) =>
      enqueue(async () => {
        const [note] = await db.getAllAsync<{
          title: string;
          page: string;
          appState: string | null;
        }>(
          `SELECT title, page, appState FROM notes WHERE id = ? AND ${IS_AVAILABLE}`,
          [id, getBinLimit()],
        );
        if (!note) {
          throw new Error(`There is no note ${id}`);
        }
        const rows = await db.getAllAsync<{ data: string }>(
          "SELECT data FROM elements WHERE noteId = ? AND NOT isDeleted",
          [id],
        );
        const elements: OrderedExcalidrawElement[] = rows.map(({ data }) =>
          JSON.parse(data),
        );
        const [fileLink = null] = await db.getAllAsync<FileLink>(
          "SELECT uri, name FROM noteFiles WHERE noteId = ?",
          [id],
        );
        return {
          id,
          title: note.title,
          /** E02: the file to save back to, or null */
          fileLink,
          page: JSON.parse(note.page) as NotePage,
          elements: orderByFractionalIndex(
            elements,
          ) as readonly StoredElement[],
          /** the website's appState keys that the note keeps, such as
           * `viewBackgroundColor` */
          appState: parseAppState(note.appState),

          /** Saves these appState keys; the others stay as they are. */
          saveAppState: (changed: NoteAppState) =>
            enqueue(() =>
              changeNote(
                id,
                `appState = json_patch(iif(json_valid(appState)
                  AND json_type(appState) = 'object', appState, '{}'), ?)`,
                JSON.stringify(changed),
              ),
            ),

          /** an image of the note, or null if it isn't stored */
          getFile: (fileId: string) =>
            enqueue(() =>
              db.getAllAsync<StoredFile>(
                "SELECT mimeType, bytes FROM files WHERE id = ?",
                [fileId],
              ),
            ).then(([file]): StoredFile | null => file ?? null),

          /**
           * Stores an image for the note's elements, under an id made from
           * its bytes (as the website's), before an element shows it. One
           * already stored under that id stays as it is; files are never
           * removed, as other notes can show them.
           */
          saveFile: (fileId: string, { mimeType, bytes }: StoredFile) =>
            enqueue(() =>
              db.runAsync(SAVE_FILE, [fileId, mimeType, Date.now(), bytes]),
            ).then(() => undefined),

          /** E02: remembers the file that the note was saved to */
          setFileLink: ({ uri, name }: FileLink) =>
            enqueue(() =>
              db.runAsync(
                `INSERT INTO noteFiles (noteId, uri, name) VALUES (?, ?, ?)
                ON CONFLICT DO UPDATE SET uri = excluded.uri, name = excluded.name`,
                [id, uri, name],
              ),
            ).then(() => undefined),

          /**
           * Saves changed elements in this note: all or none. To delete one,
           * save it with `isDeleted`; those that aren't passed stay as they are.
           *
           * Every change needs a higher `version`. Resolves to the ids of
           * elements that were not saved, as the note has a version that wins,
           * or the same version with something else in it.
           */
          save: async (changed: readonly OrderedExcalidrawElement[]) => {
            // now, as the elements could change while this waits
            const changedRows = toRows(changed);
            let outvoted: { id: string }[] = [];
            await enqueue(() =>
              db.withTransactionAsync(async () => {
                await changeNote(id, "updatedAt = ?", Date.now());
                await db.runAsync(SAVE_ELEMENTS, [id, changedRows]);
                outvoted = await db.getAllAsync(GET_OUTVOTED, [
                  changedRows,
                  id,
                ]);
              }),
            );
            return outvoted.map((element) => element.id);
          },
        };
      }),

    /** Its content is removed after 30 days. They start at the next start of
     * the app (see `emptyBin`) if the clock is behind an earlier change. */
    moveToBin: (id: string) =>
      enqueue(() =>
        changeNote(
          id,
          `deletedAt = coalesce(deletedAt,
            iif(? < (SELECT max(updatedAt) FROM notes), 0, ?))`,
          Date.now(),
          Date.now(),
        ),
      ),

    restoreFromBin: (id: string) =>
      enqueue(() => changeNote(id, "deletedAt = NULL")),

    /** B01: the library items of this device, in their order */
    getLibrary: () =>
      enqueue(() =>
        db.getAllAsync<{ item: string }>(
          "SELECT item FROM library ORDER BY position",
          [],
        ),
      ).then((rows) => rows.map(({ item }) => JSON.parse(item) as LibraryItem)),

    /** B01: replaces the library with these items, all or none */
    saveLibrary: (items: readonly LibraryItem[]) =>
      enqueue(() =>
        db.withTransactionAsync(async () => {
          await db.runAsync("DELETE FROM library", []);
          await db.runAsync(
            `INSERT INTO library (position, item)
            SELECT key, value FROM json_each(?)`,
            [JSON.stringify(items.map((item) => JSON.stringify(item)))],
          );
        }),
      ),

    /** the preferences of this device, by key */
    getSettings: () =>
      enqueue(() =>
        db.getAllAsync<{ key: string; value: string }>(
          "SELECT key, value FROM settings",
          [],
        ),
      ).then((rows) =>
        Object.fromEntries(
          rows.map(({ key, value }) => [key, JSON.parse(value)]),
        ),
      ) as Promise<Record<string, unknown>>,

    setSetting: (key: string, value: unknown) =>
      enqueue(() =>
        db.runAsync(
          "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT DO UPDATE SET value = excluded.value",
          [key, JSON.stringify(value)],
        ),
      ).then(() => undefined),
  };
};

export type Notes = Awaited<ReturnType<typeof openNotes>>;
export type NoteSession = Awaited<ReturnType<Notes["openNote"]>>;
