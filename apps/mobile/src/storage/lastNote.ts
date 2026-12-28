import type { NotePage, Notes } from "./notes";

/** Opens the note that was changed last, or a new one if there is none. */
export const openLastNote = async (notes: Notes, page: NotePage) => {
  const last = (await notes.listNotes()).find(
    ({ deletedAt }) => deletedAt === null,
  );
  return notes.openNote(last?.id ?? (await notes.createNote("", page)));
};
