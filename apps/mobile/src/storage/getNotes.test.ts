import { expect, it, vi } from "vitest";

import { openTestDatabase } from "./testDatabase";

const { openDatabaseAsync } = vi.hoisted(() => ({
  openDatabaseAsync: vi.fn(),
}));
vi.mock("expo-sqlite", () => ({ openDatabaseAsync }));

it("opens the database once, and again only after an error", async () => {
  const { getNotes } = await import("./getNotes");
  openDatabaseAsync.mockRejectedValueOnce(new Error("locked"));
  await expect(getNotes()).rejects.toThrow("locked");

  openDatabaseAsync.mockImplementation(
    async () => openTestDatabase(":memory:").db,
  );
  const [first, second] = await Promise.all([getNotes(), getNotes()]);
  expect(second).toBe(first);
  // "Try again", after an error that came later than opening the database
  await expect(first.openNote("none")).rejects.toThrow("no note");
  expect(await getNotes()).toBe(first);
  expect(openDatabaseAsync).toHaveBeenCalledTimes(2);
});
