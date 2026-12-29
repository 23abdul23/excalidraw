import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { build } from "esbuild";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OrderedExcalidrawElement } from "@excalidraw/element/types";

import { strokeToElement } from "../strokes";

import { openNotes } from "./notes";
import { openTestDatabase } from "./testDatabase";

import type { StoredElement } from "./notes";

const PAGE = { x: 0, y: 0, width: 1000 };
const DAY = 24 * 60 * 60 * 1000;

let folder: string;
let file: string;
let sqlite: ReturnType<typeof openTestDatabase>["sqlite"];
let notes: Awaited<ReturnType<typeof openNotes>>;

/** as at a start of the app */
const start = async () => {
  const database = openTestDatabase(file);
  sqlite = database.sqlite;
  notes = await openNotes(database.db);
};

beforeEach(async () => {
  folder = mkdtempSync(path.join(tmpdir(), "notes-"));
  file = path.join(folder, "notes.db");
  await start();
});

afterEach(() => {
  vi.useRealTimers();
  sqlite.close();
  rmSync(folder, { recursive: true });
});

const makeElement = (id: string, changes: object = {}) =>
  ({
    ...strokeToElement([1, 2, 0.5, 30, 40, 0.5], false),
    id,
    index: "a0",
    seed: 1,
    version: 1,
    versionNonce: 5,
    customData: {},
    ...changes,
  } as OrderedExcalidrawElement);

/** as after a restart of the app */
const restart = async () => {
  sqlite.close();
  await start();
};

/** all elements in the database, also the deleted ones */
const getRows = (noteId: string) =>
  sqlite
    .prepare("SELECT data FROM elements WHERE noteId = ? ORDER BY id")
    .all(noteId)
    .map((row) => JSON.parse((row as { data: string }).data));

const getElements = async (noteId: string) =>
  (await notes.openNote(noteId)).elements;

describe("saving", () => {
  it("keeps strokes and their order after a restart", async () => {
    const id = await notes.createNote("Title", PAGE);
    const { save } = await notes.openNote(id);
    const a = makeElement("a", { index: "a1" });
    const b = makeElement("b", { index: "a0" });
    expect(await save([a])).toEqual([]);
    expect(await save([b])).toEqual([]);
    await restart();
    expect(await notes.openNote(id)).toMatchObject({
      title: "Title",
      page: PAGE,
      elements: [b, a],
    });
  });

  it("survives a power cut", () => {
    expect(sqlite.prepare("PRAGMA journal_mode").get()).toEqual({
      journal_mode: "wal",
    });
    expect(sqlite.prepare("PRAGMA synchronous").get()).toEqual({
      synchronous: 2, // FULL
    });
  });

  it("deletes only what is marked as deleted, and keeps the mark", async () => {
    const id = await notes.createNote("", PAGE);
    const { save } = await notes.openNote(id);
    await save([makeElement("a"), makeElement("b"), makeElement("c")]);
    const deleted = makeElement("b", { version: 2, isDeleted: true });
    await save([deleted]);
    expect((await getElements(id)).map((element) => element.id)).toEqual([
      "a",
      "c",
    ]);
    expect(getRows(id)[1]).toEqual(deleted);
    // a late save of the version before
    expect(await save([makeElement("b")])).toEqual(["b"]);
    expect(getRows(id)[1]).toEqual(deleted);
  });

  it("can be repeated", async () => {
    const id = await notes.createNote("", PAGE);
    const { save } = await notes.openNote(id);
    await save([makeElement("a")]);
    expect(await save([makeElement("a")])).toEqual([]);
    expect(getRows(id)).toEqual([makeElement("a")]);
  });

  it("is fast for many elements", async () => {
    const elements = Array.from({ length: 5000 }, (_, i) =>
      makeElement(`${i}`),
    );
    const id = await notes.createNote("", PAGE, elements);
    const { save } = await notes.openNote(id);
    const start = performance.now();
    await save(elements.map((element) => ({ ...element, version: 2 })));
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it("reports a change without a new version as not saved", async () => {
    const id = await notes.createNote("", PAGE);
    const { save } = await notes.openNote(id);
    await save([makeElement("a")]);
    expect(await save([makeElement("a", { x: 99 })])).toEqual(["a"]);
    expect(getRows(id)).toEqual([makeElement("a")]);
  });

  it("saves elements as they were when it was called", async () => {
    const id = await notes.createNote("", PAGE);
    const { save } = await notes.openNote(id);
    const element = { ...makeElement("a") };
    const saving = save([element]);
    Object.assign(element, { version: 2, x: 99 });
    await saving;
    expect(getRows(id)).toEqual([makeElement("a")]);
  });

  it("saves all elements or none, and works again after an error", async () => {
    const id = await notes.createNote("", PAGE);
    const { save } = await notes.openNote(id);
    await save([makeElement("a")]);
    const change = makeElement("a", { version: 2 });
    const results = await Promise.allSettled([
      save([change, makeElement("b"), makeElement("bad", { version: 1.5 })]),
      // sent while the one before is in its transaction
      save([makeElement("c")]),
      notes.createNote("Other", PAGE),
    ]);
    expect(results.map(({ status }) => status)).toEqual([
      "rejected",
      "fulfilled",
      "fulfilled",
    ]);
    expect(getRows(id)).toEqual([makeElement("a"), makeElement("c")]);
    expect(await notes.listNotes()).toHaveLength(2);
    await save([change]);
    expect(getRows(id)[0]).toEqual(change);
  });

  it("reaches only its own note, however late", async () => {
    const first = await notes.createNote("First", PAGE);
    const second = await notes.createNote("Second", PAGE);
    const { save } = await notes.openNote(first);
    const { save: saveSecond } = await notes.openNote(second);
    const change = makeElement("a", { version: 2 });
    await Promise.all([saveSecond([makeElement("a")]), save([change])]);
    expect(getRows(first)).toEqual([change]);
    expect(getRows(second)).toEqual([makeElement("a")]);
  });

  it("merges like the website, in any order", async () => {
    // (a variable, as the types of the website don't fit the app's settings)
    const module = path.resolve(
      __dirname,
      "../../../../packages/excalidraw/data/reconcile.ts",
    );
    const { reconcileElements } = await import(/* @vite-ignore */ module);
    const random = (max: number) => Math.floor(Math.random() * max);
    const id = await notes.createNote("", PAGE);
    const { save } = await notes.openNote(id);
    let expected: OrderedExcalidrawElement[] = [];
    for (let round = 0; round < 300; round++) {
      const ids = ["a", "b", "c", "d", "e", "f"].filter(() => random(2));
      const changed = ids.map((elementId) =>
        makeElement(elementId, {
          version: 1 + random(3) + Math.floor(round / 30),
          versionNonce: random(3),
          isDeleted: !random(3),
          index: `a${elementId}`,
          x: Math.random(),
        }),
      );
      expected = reconcileElements(expected, changed, {});
      const outvoted = await save(changed);
      expect(getRows(id)).toEqual(expected);
      for (const element of changed) {
        // (each has another `x`)
        expect(outvoted.includes(element.id)).toBe(
          !expected.some(({ x }) => x === element.x),
        );
      }
    }
  });
});

describe("a new note from a file", () => {
  it("keeps elements that the app doesn't know, and the order", async () => {
    const elements: StoredElement[] = [
      { type: "hologram", id: "z", index: "a1", depth: { layers: [1, "2"] } },
      { ...makeElement("y"), index: "a2", version: 7, future: "\u0000 \ud83d" },
      { type: "text", id: "x", index: "a3", isDeleted: true },
    ];
    const id = await notes.createNote("", PAGE, elements);
    await restart();
    expect(await getElements(id)).toEqual(elements.slice(0, 2));

    // changing another element leaves them alone
    const { save } = await notes.openNote(id);
    await save([makeElement("w", { index: "a4" })]);
    expect((await getElements(id)).slice(0, 2)).toEqual(elements.slice(0, 2));
    expect(getRows(id)[1]).toEqual(elements[2]);
  });

  it("keeps elements with a missing index or id, or the same id", async () => {
    const id = await notes.createNote("", PAGE, [
      { type: "a", id: "same", index: "a5" },
      { type: "b", id: "same", index: "a5" },
      { type: "c", index: null },
      { type: "d", id: "d", index: "a1" },
      { type: "e", id: "e" },
    ]);
    const elements = await getElements(id);
    expect(elements.map(({ type }) => type)).toEqual(["a", "b", "c", "d", "e"]);
    expect(elements[0].id).toBe("same");
    expect(new Set(elements.map((element) => element.id)).size).toBe(5);
  });

  it("never changes another note", async () => {
    const first = await notes.createNote("", PAGE, [makeElement("a")]);
    const second = await notes.createNote("", PAGE, [
      makeElement("a", { version: 9 }),
    ]);
    expect(second).not.toBe(first);
    expect(getRows(first)).toEqual([makeElement("a")]);
  });

  it("isn't made if one of its elements can't be saved", async () => {
    const elements = [makeElement("a"), makeElement("b", { version: "new" })];
    await expect(notes.createNote("", PAGE, elements)).rejects.toThrow();
    expect(await notes.listNotes()).toEqual([]);
  });
});

describe("files", () => {
  it("gives the bytes of a stored image, or null", async () => {
    const noteId = await notes.createNote("", PAGE);
    sqlite
      .prepare("INSERT INTO files VALUES (?, ?, ?, ?)")
      .run("f1", "image/png", 1, new Uint8Array([1, 2, 3]));
    const { getFile } = await notes.openNote(noteId);
    const file = await getFile("f1");
    expect(file?.mimeType).toBe("image/png");
    expect([...file!.bytes]).toEqual([1, 2, 3]);
    expect(await getFile("f2")).toBeNull();
  });

  it("stores an image once, and keeps the first under its id", async () => {
    const noteId = await notes.createNote("", PAGE);
    const { getFile, saveFile } = await notes.openNote(noteId);
    const bytes = new Uint8Array([4, 5, 6]);
    await saveFile("f3", { mimeType: "image/jpeg", bytes });
    await saveFile("f3", { mimeType: "image/png", bytes: new Uint8Array([7]) });
    const file = await getFile("f3");
    expect(file?.mimeType).toBe("image/jpeg");
    expect([...file!.bytes]).toEqual([4, 5, 6]);
  });

  it("are stored with a note made from a file, with the file to save to", async () => {
    const link = { uri: "content://docs/1", name: "Plan.excalidraw" };
    const noteId = await notes.createNote(
      "Plan",
      PAGE,
      [makeElement("s1")],
      [["f4", { mimeType: "image/png", bytes: new Uint8Array([8]) }]],
      link,
    );
    await restart();
    const note = await notes.openNote(noteId);
    expect(note).toMatchObject({ id: noteId, title: "Plan", fileLink: link });
    expect([...(await note.getFile("f4"))!.bytes]).toEqual([8]);
    expect(note.elements.map(({ id }) => id)).toEqual(["s1"]);
  });

  it("remember the file a note was last saved to, for that note only", async () => {
    const first = await notes.createNote("", PAGE);
    const second = await notes.createNote("", PAGE);
    const note = await notes.openNote(first);
    expect(note.fileLink).toBeNull();
    await note.setFileLink({ uri: "content://a", name: "a.excalidraw" });
    await note.setFileLink({ uri: "content://b", name: "b.excalidraw" });
    expect((await notes.openNote(first)).fileLink).toEqual({
      uri: "content://b",
      name: "b.excalidraw",
    });
    expect((await notes.openNote(second)).fileLink).toBeNull();
  });
});

describe("notes that aren't there", () => {
  it("can't be opened, binned or restored", async () => {
    await expect(notes.openNote("none")).rejects.toThrow("no note none");
    await expect(notes.moveToBin("none")).rejects.toThrow("no note none");
    await expect(notes.restoreFromBin("none")).rejects.toThrow("no note none");
  });
});

describe("the bin", () => {
  it("keeps the content for 30 days, also of late saves", async () => {
    const now = Date.now();
    vi.useFakeTimers({ toFake: ["Date"], now });
    const id = await notes.createNote("", PAGE, [makeElement("a")]);
    const { save } = await notes.openNote(id);
    await notes.moveToBin(id);
    await save([makeElement("b")]);
    vi.setSystemTime(now + 29 * DAY);
    // (binned already, so this doesn't start the 30 days again)
    await notes.moveToBin(id);
    await restart();
    expect(await notes.listNotes()).toMatchObject([{ id, deletedAt: now }]);
    await notes.restoreFromBin(id);
    vi.setSystemTime(now + 99 * DAY);
    await restart();
    expect(await getElements(id)).toHaveLength(2);
  });

  it("then removes it for good, but not the row and the marks", async () => {
    const now = Date.now();
    vi.useFakeTimers({ toFake: ["Date"], now });
    const other = await notes.createNote("", PAGE, [makeElement("a")]);
    const id = await notes.createNote("", PAGE, [
      makeElement("a"),
      makeElement("b", { isDeleted: true }),
    ]);
    const { save } = await notes.openNote(id);
    await notes.moveToBin(id);
    vi.setSystemTime(now + 31 * DAY);
    await expect(save([makeElement("c")])).rejects.toThrow("no note");
    await (await notes.openNote(other)).save([makeElement("d")]);
    await restart();
    expect(getRows(id)).toEqual([
      { id: "b", version: 1, versionNonce: 5, isDeleted: true },
    ]);
    expect(await notes.listNotes()).toMatchObject([{ id: other }]);
    expect(await getElements(other)).toHaveLength(2);
    await expect(notes.openNote(id)).rejects.toThrow("no note");
    await expect(notes.restoreFromBin(id)).rejects.toThrow("no note");
    expect(
      sqlite.prepare("SELECT deletedAt FROM notes WHERE id = ?").get(id),
    ).toEqual({ deletedAt: now });
  });
});

describe("the bin with a wrong clock", () => {
  const NOW = Date.UTC(2027, 0, 1);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  });

  /** changes another note at this time, and starts the app again */
  const goOn = async (time: number) => {
    vi.setSystemTime(time);
    const id = await notes.createNote("Other", PAGE);
    await (await notes.openNote(id)).save([makeElement("a")]);
    await restart();
  };

  it.each([
    ["before the note was made", 0],
    ["before the last change", NOW + 50 * DAY],
  ])("keeps the content if the clock was %s", async (_, wrongTime) => {
    const id = await notes.createNote("", PAGE, [makeElement("a")]);
    vi.setSystemTime(NOW + 90 * DAY);
    const { save } = await notes.openNote(id);
    await save([makeElement("b")]);
    vi.setSystemTime(wrongTime);
    await notes.moveToBin(id);
    // right again, first without a restart
    vi.setSystemTime(NOW + 91 * DAY);
    expect(await notes.listNotes()).toHaveLength(1);
    await goOn(NOW + 91 * DAY);
    expect(await getElements(id)).toHaveLength(2);
    // the 30 days start now
    await goOn(NOW + 120 * DAY);
    expect(await getElements(id)).toHaveLength(2);
    await goOn(NOW + 122 * DAY);
    expect(getRows(id)).toEqual([]);
  });

  it("keeps the content if the clock is far ahead at a start", async () => {
    const id = await notes.createNote("", PAGE, [makeElement("a")]);
    await notes.moveToBin(id);
    vi.setSystemTime(NOW + 9999 * DAY);
    await restart();
    expect(getRows(id)).toHaveLength(1);
    vi.setSystemTime(NOW + DAY);
    await restart();
    await notes.restoreFromBin(id);
    expect(await getElements(id)).toHaveLength(1);
  });
});

describe("a bin that can't be emptied", () => {
  it("doesn't keep the notes closed, and is emptied later", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const id = await notes.createNote("", PAGE, [makeElement("a")]);
    await notes.moveToBin(id);
    vi.setSystemTime(Date.now() + 31 * DAY);
    const other = await notes.createNote("", PAGE, [makeElement("a")]);
    sqlite.exec(`CREATE TRIGGER full BEFORE DELETE ON elements
      BEGIN SELECT raise(ABORT, 'disk full'); END`);
    await restart();
    expect(log).toHaveBeenCalledWith(expect.stringContaining("disk full"));
    log.mockRestore();
    expect(await getElements(other)).toHaveLength(1);
    await (await notes.openNote(other)).save([makeElement("b")]);
    expect(getRows(id)).toHaveLength(1);

    sqlite.exec("DROP TRIGGER full");
    await restart();
    expect(getRows(id)).toEqual([]);
    expect(await getElements(other)).toHaveLength(2);
  });
});

describe("a killed process", () => {
  /** Runs killedWriter.ts; resolves to the number of groups it had saved. */
  const run = async (noteId: string, args: string[], killAfter?: number) => {
    const script = path.join(folder, "writer.cjs");
    await build({
      entryPoints: [path.join(__dirname, "killedWriter.ts")],
      outfile: script,
      bundle: true,
      platform: "node",
      conditions: ["excalidraw-source"],
      define: { "import.meta.env": JSON.stringify({ MODE: "production" }) },
      logLevel: "error",
    });
    const writer = spawn(process.execPath, [script, file, noteId, ...args], {
      stdio: ["ignore", "pipe", "inherit"],
    });
    let output = "";
    let isKilled = false;
    writer.stdout.on("data", (data) => {
      output += data;
      if (killAfter && output.split("\n").length > killAfter && !isKilled) {
        isKilled = true;
        // somewhere in one of the next groups
        setTimeout(() => writer.kill("SIGKILL"), Math.random() * 20);
      }
    });
    const signal = await new Promise((resolve) =>
      writer.on("close", (_, killedBy) => resolve(killedBy)),
    );
    expect(signal).toBe("SIGKILL");
    return output.split("\n").length - 1;
  };

  const getGroupSizes = (noteId: string) =>
    sqlite
      .prepare(
        `SELECT count(*) AS size FROM elements WHERE noteId = ?
        GROUP BY CAST(id AS INTEGER) ORDER BY CAST(id AS INTEGER)`,
      )
      .all(noteId)
      .map((row) => (row as { size: number }).size);

  it("leaves nothing of a save that wasn't finished", async () => {
    const id = await notes.createNote("", PAGE);
    sqlite.close();
    expect(await run(id, ["3"])).toBe(3);
    await start();
    expect(getGroupSizes(id)).toEqual([20, 20, 20]);
    expect(sqlite.prepare("PRAGMA integrity_check").get()).toEqual({
      integrity_check: "ok",
    });
    const { save } = await notes.openNote(id);
    expect(await save([makeElement("a")])).toEqual([]);
  }, 60_000);

  it("keeps every save that was, whenever it's killed", async () => {
    for (let i = 0; i < 5; i++) {
      const id = await notes.createNote("", PAGE);
      sqlite.close();
      const saved = await run(id, [], 5);
      await start();
      const sizes = getGroupSizes(id);
      // the last one may have been saved without being printed
      expect(sizes.length - saved).toBeOneOf([0, 1]);
      expect(sizes.every((size) => size === 20)).toBe(true);
      expect(sqlite.prepare("PRAGMA integrity_check").get()).toEqual({
        integrity_check: "ok",
      });
    }
  }, 60_000);
});

describe("library", () => {
  it("keeps the items in their order, replaced all at once", async () => {
    expect(await notes.getLibrary()).toEqual([]);
    const items = [
      {
        id: "a",
        status: "unpublished",
        elements: [{ id: "x", type: "future" }],
      },
      { id: "b", elements: [] },
    ];
    await notes.saveLibrary(items);
    await restart();
    expect(await notes.getLibrary()).toEqual(items);
    await notes.saveLibrary([items[1]]);
    expect(await notes.getLibrary()).toEqual([items[1]]);
  });
});
