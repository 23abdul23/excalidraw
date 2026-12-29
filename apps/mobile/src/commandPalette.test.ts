import { expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  I18nManager: {},
  StyleSheet: { create: (styles: object) => styles },
}));

const { filterCommands } = await import("./CommandPalette");

const commands = ["Rectangle", "Zoom in", "Zoom out", "Clear canvas"].map(
  (label) => ({ label, onPress: () => {} }),
);

it("finds the commands with every typed word, in any case", () => {
  const labels = (query: string) =>
    filterCommands(commands, query).map(({ label }) => label);
  expect(labels("zoom")).toEqual(["Zoom in", "Zoom out"]);
  expect(labels("OUT zo")).toEqual(["Zoom out"]);
  expect(labels("")).toHaveLength(4);
  expect(labels("nothing")).toEqual([]);
});
