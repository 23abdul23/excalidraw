// Run by notes.test.ts in a process of its own, which gets killed: saves
// groups of strokes, and prints the number of each one that was saved.
import { writeSync } from "node:fs";

import type { OrderedExcalidrawElement } from "@excalidraw/element/types";

import { strokeToElement } from "../strokes";

import { openNotes } from "./notes";
import { openTestDatabase } from "./testDatabase";

const [path, noteId, killedGroup] = process.argv.slice(2);

const { db } = openTestDatabase(path);

const main = async () => {
  const { save } = await (await openNotes(db)).openNote(noteId);
  const { withTransactionAsync } = db;
  for (let group = 0; ; group++) {
    if (String(group) === killedGroup) {
      // everything is written, but not committed
      db.withTransactionAsync = (task) =>
        withTransactionAsync(async () => {
          await task();
          process.kill(process.pid, "SIGKILL");
        });
    }
    // enough to not fit into SQLite's memory, so that a part is in the file
    const size = String(group) === killedGroup ? 2000 : 20;
    const points = Array.from({ length: 300 }, (_, i) =>
      i % 3 === 2 ? 0.5 : Math.random() * 1000,
    );
    await save(
      Array.from({ length: size }, (_, i) => ({
        ...strokeToElement(points, false),
        id: `${group}-${i}`,
        index: "a0" as OrderedExcalidrawElement["index"],
      })),
    );
    writeSync(1, `${group}\n`);
  }
};

main();
