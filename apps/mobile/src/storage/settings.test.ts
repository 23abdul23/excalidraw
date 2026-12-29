import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, expect, it } from "vitest";

import { openNotes } from "./notes";
import { openTestDatabase } from "./testDatabase";

const PAGE = { x: 0, y: 0, width: 1000 };

let folder: string;
let database: ReturnType<typeof openTestDatabase>;

const start = () => {
  database = openTestDatabase(path.join(folder, "notes.db"));
  return openNotes(database.db);
};

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "settings-"));
});

afterEach(() => {
  database.sqlite.close();
  rmSync(folder, { recursive: true });
});

it("keeps the settings of the device across starts", async () => {
  let notes = await start();
  expect(await notes.getSettings()).toEqual({});
  await notes.setSetting("isGrid", true);
  await notes.setSetting("isGrid", false);
  await notes.setSetting("mode", "systemDesign");
  database.sqlite.close();
  notes = await start();
  expect(await notes.getSettings()).toEqual({
    isGrid: false,
    mode: "systemDesign",
  });
});

it("saves a note's appState keys, keeping the others", async () => {
  let notes = await start();
  const id = await notes.createNote("", PAGE);
  expect((await notes.openNote(id)).appState).toEqual({});
  database.sqlite
    .prepare("UPDATE notes SET appState = ? WHERE id = ?")
    .run(JSON.stringify({ gridSize: 20 }), id);
  await (
    await notes.openNote(id)
  ).saveAppState({ viewBackgroundColor: "#ffc9c9" });
  database.sqlite.close();
  notes = await start();
  expect((await notes.openNote(id)).appState).toEqual({
    gridSize: 20,
    viewBackgroundColor: "#ffc9c9",
  });
});

it("opens and saves a note whose appState isn't a JSON object", async () => {
  const notes = await start();
  for (const stored of ["not json", "[1]", "3", "null"]) {
    const id = await notes.createNote("", PAGE);
    database.sqlite
      .prepare("UPDATE notes SET appState = ? WHERE id = ?")
      .run(stored, id);
    const note = await notes.openNote(id);
    expect(note.appState).toEqual({});
    await note.saveAppState({ viewBackgroundColor: "#ffc9c9" });
    expect((await notes.openNote(id)).appState).toEqual({
      viewBackgroundColor: "#ffc9c9",
    });
  }
});
