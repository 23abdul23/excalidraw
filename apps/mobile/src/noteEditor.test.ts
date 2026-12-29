import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OrderedExcalidrawElement } from "@excalidraw/element/types";

import { NoteEditor } from "./noteEditor";
import { openLastNote } from "./storage/lastNote";
import { openNotes } from "./storage/notes";
import { openTestDatabase } from "./storage/testDatabase";
import { shapeToElement } from "./shapes";
import { arrowToElement } from "./arrows";
import { strokeToElement } from "./strokes";
import { reorder } from "./arrange";
import { duplicateSelected } from "./duplicate";

import type { SaveStatus } from "./noteEditor";
import type { Notes, StoredElement } from "./storage/notes";

const PAGE = { x: 0, y: 0, width: 1000 };

let folder: string;
let sqlite: ReturnType<typeof openTestDatabase>["sqlite"];
let notes: Notes;
let editor: NoteEditor;
let noteId: string;
/** makes writes to the database fail */
let isBroken: boolean;
let statuses: SaveStatus[];

/** as after a start of the app */
const open = async () => {
  const database = openTestDatabase(path.join(folder, "notes.db"));
  sqlite = database.sqlite;
  const { runAsync } = database.db;
  database.db.runAsync = (async (...args: Parameters<typeof runAsync>) => {
    const result = await runAsync(...args);
    if (isBroken) {
      throw new Error("disk full");
    }
    return result;
  }) as typeof runAsync;
  notes = await openNotes(database.db);
  statuses = [];
  const session = await openLastNote(notes, PAGE);
  editor = new NoteEditor(session, () => statuses.push(editor.status));
  [{ id: noteId }] = await notes.listNotes();
};

const restart = async () => {
  await whenSaved();
  const before = getShown();
  sqlite.close();
  await open();
  // what was shown is what is there again
  expect(getShown()).toEqual(before);
};

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  folder = mkdtempSync(path.join(tmpdir(), "editor-"));
  isBroken = false;
  await open();
});

afterEach(() => {
  vi.restoreAllMocks();
  sqlite.close();
  rmSync(folder, { recursive: true });
});

const whenSaved = () =>
  vi.waitFor(() => expect(editor.status).toBe("saved"), 5000);

/** the strokes on the page, bottom to top; each is at its own height */
const getShown = () =>
  editor
    .getIds()
    .flatMap((id) => editor.getStroke(id) ?? [])
    .map((stroke) => stroke.y);

const getRows = () =>
  sqlite
    .prepare("SELECT data FROM elements WHERE noteId = ?")
    .all(noteId)
    .map((row) =>
      JSON.parse((row as { data: string }).data),
    ) as OrderedExcalidrawElement[];

const write = (y: number) =>
  editor.add(strokeToElement([100, y, 0.5, 200, y, 0.5], false));

const erase = (...ys: number[]) =>
  editor.erase(ys.flatMap((y) => [150, y, 0.5]));

describe("NoteEditor", () => {
  it("adds shapes on top, saved, and undoes them", async () => {
    write(100);
    const shape = shapeToElement(
      "diamond",
      { x: 10, y: 10 },
      { x: 60, y: 40 },
      { keepRatio: false, fromCenter: false, color: "#1e1e1e", tapSlop: 1 },
    );
    await editor.add(shape);
    expect(editor.getIds().at(-1)).toBe(shape.id);
    expect(editor.getElement(shape.id)).toMatchObject({
      type: "diamond",
      width: 50,
      height: 30,
    });
    editor.undo();
    expect(editor.getElement(shape.id)).toBeNull();
    editor.redo();
    await restart();
    expect(getRows().find(({ id }) => id === shape.id)?.type).toBe("diamond");
    expect(editor.getElement(shape.id)?.type).toBe("diamond");
  });

  it("adds an arrow and binds it to a shape in one step", async () => {
    const shape = shapeToElement(
      "rectangle",
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { keepRatio: false, fromCenter: false, color: "#1e1e1e", tapSlop: 1 },
    );
    await editor.add(shape);
    const { arrow, changed } = arrowToElement(
      { points: [50, 50, 400, 50], isClosed: false },
      "#1e1e1e",
      [editor.getElement(shape.id)!],
      1,
    );
    await editor.add(arrow, changed);
    const bound = [{ id: arrow.id, type: "arrow" }];
    expect(editor.getElement(shape.id)?.boundElements).toEqual(bound);
    expect(editor.getElement(arrow.id)).toMatchObject({
      startBinding: { elementId: shape.id },
    });
    editor.undo();
    expect(editor.getElement(arrow.id)).toBeNull();
    expect(editor.getElement(shape.id)?.boundElements).toEqual([]);
    editor.redo();
    await restart();
    expect(getRows().find(({ id }) => id === shape.id)?.boundElements).toEqual(
      bound,
    );
  });

  it("adds an element below another, kept in that order", async () => {
    const shape = (x: number) =>
      shapeToElement(
        "rectangle",
        { x, y: 0 },
        { x: x + 50, y: 50 },
        { keepRatio: false, fromCenter: false, color: "#1e1e1e", tapSlop: 1 },
      );
    const [a, b, middle] = [shape(0), shape(100), shape(200)];
    await editor.add(a);
    await editor.add(b);
    await editor.add(middle, [], b.id);
    const order = [a.id, middle.id, b.id];
    expect(editor.getIds()).toEqual(order);
    const indices = order.map((id) => editor.getElement(id)!.index!);
    expect([...indices].sort()).toEqual(indices);
    editor.undo();
    expect(editor.getElement(middle.id)).toBeNull();
    editor.redo();
    await restart();
    expect(editor.getIds()).toEqual(order);
  });

  it("reorders by index changes, and undoes that (O01)", async () => {
    const shape = (x: number) =>
      shapeToElement(
        "rectangle",
        { x, y: 0 },
        { x: x + 50, y: 50 },
        { keepRatio: false, fromCenter: false, color: "#1e1e1e", tapSlop: 1 },
      );
    const [a, b, c] = [shape(0), shape(100), shape(200)];
    await editor.add(a);
    await editor.add(b);
    await editor.add(c);
    const shown = () =>
      editor.getIds().flatMap((id) => editor.getElement(id) ?? []);
    await editor.transform(reorder(shown(), new Set([c.id]), "toBack"));
    expect(editor.getIds()).toEqual([c.id, a.id, b.id]);
    editor.undo();
    expect(editor.getIds()).toEqual([a.id, b.id, c.id]);
    editor.redo();
    await restart();
    expect(editor.getIds()).toEqual([c.id, a.id, b.id]);
  });

  it("adds duplicates in place in one step, and undoes that (O07)", async () => {
    const shape = (x: number) =>
      shapeToElement(
        "rectangle",
        { x, y: 0 },
        { x: x + 50, y: 50 },
        { keepRatio: false, fromCenter: false, color: "#1e1e1e", tapSlop: 1 },
      );
    const [a, b] = [shape(0), shape(100)];
    await editor.add(a);
    await editor.add(b);
    const shown = () =>
      editor.getIds().flatMap((id) => editor.getElement(id) ?? []);
    const { added, changed } = duplicateSelected(
      shown(),
      new Set([a.id]),
      null,
    );
    await editor.addAll(added, changed);
    expect(editor.getIds()).toEqual([a.id, added[0].id, b.id]);
    editor.undo();
    expect(editor.getElement(added[0].id)).toBeNull();
    editor.redo();
    await restart();
    expect(editor.getIds()).toEqual([a.id, added[0].id, b.id]);
  });

  it("adds pasted elements on top, in their order (O08)", async () => {
    write(100);
    const shape = (x: number) =>
      shapeToElement(
        "rectangle",
        { x, y: 0 },
        { x: x + 50, y: 50 },
        { keepRatio: false, fromCenter: false, color: "#1e1e1e", tapSlop: 1 },
      );
    // (indices from elsewhere, lower than those here)
    const pasted = [shape(0), shape(100)].map((each, i) => ({
      ...each,
      index: `Zz${i}` as never,
    }));
    await editor.addAll(pasted, [], true);
    expect(editor.getIds().slice(-2)).toEqual(pasted.map(({ id }) => id));
    await restart();
    expect(editor.getIds().slice(-2)).toEqual(pasted.map(({ id }) => id));
  });

  it("shows the same strokes after a restart, in the same order", async () => {
    write(300);
    write(100);
    await write(200);
    expect(getShown()).toEqual([300, 100, 200]);
    await restart();
    expect(getShown()).toEqual([300, 100, 200]);
    // new ones go above those that were there
    write(50);
    await restart();
    expect(getShown()).toEqual([300, 100, 200, 50]);
    const indices = editor
      .getIds()
      .map((id) => editor.getStroke(id)!.index as string);
    expect(new Set(indices).size).toBe(4);
    expect(await notes.listNotes()).toHaveLength(1);
  });

  it("undoes and redoes writing and erasing, always with newer versions", async () => {
    write(100);
    write(200);
    write(300);
    erase(100, 200);
    expect(getShown()).toEqual([300]);

    const versions: number[][] = [];
    const check = async (shown: number[]) => {
      expect(getShown()).toEqual(shown);
      await whenSaved();
      const rows = getRows();
      expect(
        rows
          .filter(({ isDeleted }) => !isDeleted)
          .map(({ y }) => y)
          .sort(),
      ).toEqual(shown);
      versions.push(rows.map(({ version }) => version));
    };
    await check([300]);
    editor.undo();
    await check([100, 200, 300]);
    editor.undo();
    await check([100, 200]);
    editor.redo();
    await check([100, 200, 300]);
    editor.redo();
    await check([300]);
    expect(editor.canRedo).toBe(false);
    versions
      .slice(1)
      .forEach((later, i) =>
        later.forEach((version, row) =>
          expect(version).toBeGreaterThanOrEqual(versions[i][row]),
        ),
      );
    await restart();
    expect(getShown()).toEqual([300]);
  });

  it("has nothing to undo after a restart, or to redo after a change", async () => {
    write(100);
    write(200);
    erase(100);
    editor.undo();
    editor.undo();
    expect(editor.canRedo).toBe(true);
    write(300);
    expect(editor.canRedo).toBe(false);
    editor.redo();
    expect(getShown()).toEqual([100, 300]);
    await restart();
    expect(editor.canUndo).toBe(false);
    editor.undo();
    editor.redo();
    expect(getShown()).toEqual([100, 300]);
    // nor does undoing something new bring back what was deleted before
    erase(100);
    editor.undo();
    await restart();
    expect(getShown()).toEqual([100, 300]);
  });

  it("adds no step for an eraser that touches nothing", () => {
    erase(500);
    expect(editor.canUndo).toBe(false);
    expect(editor.status).toBe("saved");
  });

  it("can erase and undo while a save is pending", async () => {
    write(100);
    write(200);
    erase(100);
    expect(editor.status).toBe("saving");
    await restart();
    expect(getShown()).toEqual([200]);
    expect(getRows()).toHaveLength(2);

    write(300);
    // (the write is on its way now)
    await new Promise(setImmediate);
    erase(200, 300);
    editor.undo();
    editor.undo();
    await restart();
    expect(getShown()).toEqual([200]);
  });

  it("says saved only when everything is", async () => {
    write(100);
    write(200);
    expect(statuses).toEqual(["saving", "saving"]);
    await whenSaved();
    expect(getRows()).toHaveLength(2);
    expect(statuses).toEqual(["saving", "saving", "saved"]);
  });

  it("keeps strokes and a warning until a failed write works", async () => {
    await write(100);
    isBroken = true;
    statuses = [];
    await write(200); // (resolves, so that the pen's copy goes away)
    expect(editor.status).toBe("failed");
    // the warning stays while it tries again
    await write(300);
    erase(100);
    expect(statuses).not.toContain("saved");
    expect(statuses.slice(1)).not.toContain("saving");
    expect(getShown()).toEqual([200, 300]);
    expect(getRows().map(({ y }) => y)).toEqual([100]);

    // all three writes have failed, so that only trying again can help
    await vi.waitFor(() => expect(console.error).toHaveBeenCalledTimes(3));
    isBroken = false;
    await whenSaved();
    await restart();
    expect(getShown()).toEqual([200, 300]);
  });

  it("says saved after repeating a write that had worked after all", async () => {
    const { save } = await notes.openNote(noteId);
    let isUncertain = true;
    const session = {
      elements: [],
      save: async (...args: Parameters<typeof save>) => {
        const outvoted = await save(...args);
        if (isUncertain) {
          isUncertain = false;
          throw new Error("no answer");
        }
        return outvoted;
      },
    };
    editor = new NoteEditor(session, () => statuses.push(editor.status));
    await write(100);
    expect(getRows()).toHaveLength(1);
    expect(editor.status).toBe("failed");
    await whenSaved();
    expect(statuses).not.toContain("outvoted");
    expect(getRows()).toHaveLength(1);
  });

  it("saves a stroke that can't be drawn", async () => {
    const { save } = await notes.openNote(noteId);
    let hasFailed = false;
    editor = new NoteEditor({ elements: [], save }, () => {
      if (!hasFailed) {
        hasFailed = true;
        throw new Error("no memory");
      }
    });
    expect(() => write(100)).toThrow("no memory");
    await whenSaved();
    expect(getRows()).toHaveLength(1);
  });

  it("warns if the note has a newer version of a stroke", async () => {
    await write(100);
    const [row] = getRows();
    const { save } = await notes.openNote(noteId);
    await save([{ ...row, version: 9 }]);
    erase(100);
    await vi.waitFor(() => expect(editor.status).toBe("outvoted"));
    await write(200);
    expect(editor.status).toBe("outvoted");
    expect(getRows()).toHaveLength(2);
  });
});

describe("NoteEditor with elements of a file", () => {
  /** opens a new note with these elements, as from a file */
  const openWith = async (elements: StoredElement[]) => {
    noteId = await notes.createNote("File", PAGE, elements);
    const session = await notes.openNote(noteId);
    editor = new NoteEditor(session, () => statuses.push(editor.status));
  };

  const KNOWN = [
    "text",
    "freedraw",
    "image",
    "line",
    "draw",
    "arrow",
    "ellipse",
    "rectangle",
    "diamond",
    "iframe",
    "embeddable",
    "stickynote",
    "magicframe",
    "frame",
  ];

  it("keeps what it doesn't know as it was, while the rest changes", async () => {
    const unknown = {
      id: "u1",
      type: "unicorn",
      version: 3,
      versionNonce: 7,
      isDeleted: false,
      horn: { length: 12 },
    };
    await openWith([unknown, { id: "u2", type: "unicorn", isDeleted: true }]);
    expect(editor.unknownCount).toBe(1);
    expect(editor.getElement("u1")).toBeNull();
    write(100);
    erase(100);
    editor.undo();
    await whenSaved();
    await restart();
    const row = getRows().find(({ id }) => id === "u1")!;
    expect(row).toEqual({ ...unknown, index: row.index });
    expect(editor.unknownCount).toBe(1);
    expect(getShown()).toEqual([100]);
  });

  it("shows old elements repaired, but saves them as they were", async () => {
    const old = {
      id: "r1",
      type: "rectangle",
      x: 10,
      y: 20,
      width: 30,
      height: 40,
    };
    await openWith([old]);
    expect(editor.getElement("r1")).toMatchObject({
      ...old,
      opacity: 100,
      strokeColor: expect.any(String),
    });
    await write(100);
    const row = getRows().find(({ id }) => id === "r1")!;
    expect(row).toEqual({ ...old, index: row.index });
  });

  it("saves only what was moved over what is saved, and undoes it", async () => {
    const old = {
      id: "r1",
      type: "rectangle",
      x: 10,
      y: 20,
      width: 30,
      height: 40,
      version: 2,
      futureField: { keep: true },
    };
    await openWith([old]);
    const shown = editor.getElement("r1")!;
    await editor.transform([{ ...shown, x: 110, y: 220, version: 99 }]);
    const moved = getRows().find(({ id }) => id === "r1")!;
    const { version: _, ...rest } = old;
    expect(moved).toMatchObject({ ...rest, x: 110, y: 220 });
    // (no defaults of the shown copy were added)
    expect(moved).not.toHaveProperty("opacity");
    expect(moved.version).toBeGreaterThan(2);
    expect(editor.getElement("r1")).toMatchObject({ x: 110, y: 220 });

    editor.undo();
    await whenSaved();
    const undone = getRows().find(({ id }) => id === "r1")!;
    expect(undone).toMatchObject({ ...rest, x: 10, y: 20 });
    expect(undone.version).toBeGreaterThan(moved.version);
    editor.redo();
    await whenSaved();
    expect(getRows().find(({ id }) => id === "r1")).toMatchObject({ x: 110 });
    // nothing changed, nothing to undo
    const steps = editor.canUndo;
    await editor.transform([editor.getElement("r1")!]);
    expect(editor.canUndo).toBe(steps);
  });

  it("deletes elements with their labels in one step, and undoes that", async () => {
    await openWith([
      {
        id: "box",
        type: "rectangle",
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        boundElements: [{ id: "label", type: "text" }],
      },
      {
        id: "label",
        type: "text",
        x: 10,
        y: 10,
        width: 50,
        height: 20,
        text: "Hi",
        originalText: "Hi",
        containerId: "box",
      },
      { id: "other", type: "rectangle", x: 0, y: 100, width: 10, height: 10 },
    ]);
    // (without versions, as in old files)
    await editor.delete(["box"]);
    expect(editor.getElement("box")).toBeNull();
    expect(editor.getElement("label")).toBeNull();
    expect(editor.getElement("other")).not.toBeNull();
    editor.undo();
    expect(editor.getElement("box")).not.toBeNull();
    expect(editor.getElement("label")).not.toBeNull();
    await whenSaved();
    const rows = getRows();
    expect(rows.every(({ isDeleted }) => !isDeleted)).toBe(true);
    expect(rows.find(({ id }) => id === "box")!.version).toBe(3);
    // nothing to delete, nothing to undo
    editor.undo();
    await editor.delete(["gone"]);
    expect(editor.canUndo).toBe(false);
  });

  it("loosens arrows from what is deleted, and takes things out of a deleted frame, in the same step", async () => {
    await openWith([
      {
        id: "box",
        type: "rectangle",
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        boundElements: [{ id: "arrow", type: "arrow" }],
      },
      {
        id: "arrow",
        type: "arrow",
        x: 100,
        y: 25,
        width: 100,
        height: 0,
        points: [
          [0, 0],
          [100, 0],
        ],
        startBinding: { elementId: "box", fixedPoint: [1, 0.5], mode: "orbit" },
        endBinding: null,
      },
      { id: "frame", type: "frame", x: 300, y: 0, width: 200, height: 200 },
      {
        id: "child",
        type: "ellipse",
        x: 320,
        y: 20,
        width: 50,
        height: 50,
        frameId: "frame",
      },
    ]);
    await editor.delete(["box", "frame"]);
    expect(editor.getElement("arrow")).toHaveProperty("startBinding", null);
    expect(editor.getElement("child")!.frameId).toBeNull();
    editor.undo();
    expect(editor.getElement("box")).not.toBeNull();
    expect(editor.getElement("arrow")).toHaveProperty(
      "startBinding.elementId",
      "box",
    );
    expect(editor.getElement("child")!.frameId).toBe("frame");
    expect(editor.canUndo).toBe(false);
    await whenSaved();
    const rows = getRows();
    expect(rows.find(({ id }) => id === "child")!.frameId).toBe("frame");
  });

  it("knows the types that the engine can repair", async () => {
    await openWith(
      KNOWN.map((type, i) => ({
        id: `e${i}`,
        type,
        x: 0,
        y: 0,
        width: 10,
        height: 10,
      })),
    );
    expect(editor.unknownCount).toBe(0);
    KNOWN.forEach((type, i) =>
      expect(editor.getElement(`e${i}`), type).not.toBeNull(),
    );
  });
});

describe("openLastNote", () => {
  it("opens none that was binned while the clock was wrong", async () => {
    await write(100);
    vi.useFakeTimers({ toFake: ["Date"], now: 0 });
    try {
      await notes.moveToBin(noteId);
      expect(await notes.listNotes()).toMatchObject([{ deletedAt: 0 }]);
      expect((await openLastNote(notes, PAGE)).elements).toEqual([]);
      expect(await notes.listNotes()).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the note that was changed last, but none in the bin", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.advanceTimersByTime(1000);
      const second = await notes.createNote("Second", PAGE);
      expect((await openLastNote(notes, PAGE)).title).toBe("Second");
      vi.advanceTimersByTime(1000);
      await write(100);
      expect((await openLastNote(notes, PAGE)).title).toBe("");
      await notes.moveToBin(noteId);
      expect((await openLastNote(notes, PAGE)).title).toBe("Second");
      await notes.moveToBin(second);
      expect((await openLastNote(notes, PAGE)).elements).toEqual([]);
      expect(await notes.listNotes()).toHaveLength(3);
    } finally {
      vi.useRealTimers();
    }
  });
});
