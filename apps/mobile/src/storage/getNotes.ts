import { openDatabaseAsync } from "expo-sqlite";

import { openNotes } from "./notes";

import type { Notes } from "./notes";

let notes: Promise<Notes> | null = null;

/**
 * The notes of the app, opened once however often this is called; again only
 * if that failed. Two of them on one connection would end each other's
 * transactions, so each attempt also has a connection of its own.
 */
export const getNotes = () => {
  notes ??= openDatabaseAsync("notes.db", { useNewConnection: true })
    .then(openNotes)
    .catch((error) => {
      notes = null;
      throw error;
    });
  return notes;
};
