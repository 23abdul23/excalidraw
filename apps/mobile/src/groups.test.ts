import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
  syncInvalidIndices,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import {
  canGroup,
  canUngroup,
  deselectGroups,
  getGroupToEdit,
  groupSelected,
  selectGroups,
  ungroupSelected,
} from "./groups";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const make = () => {
  const elements = convertToExcalidrawElements(
    [
      {
        type: "rectangle",
        id: "a",
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        label: { text: "A" },
      },
      { type: "rectangle", id: "b", x: 200, y: 0, width: 50, height: 50 },
      { type: "ellipse", id: "c", x: 500, y: 0, width: 100, height: 40 },
    ],
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[];
  syncInvalidIndices(elements);
  return elements;
};

/** the elements with the changes */
const apply = (
  elements: NonDeletedExcalidrawElement[],
  changed: NonDeletedExcalidrawElement[],
) => {
  const byId = new Map(changed.map((element) => [element.id, element]));
  return elements.map((element) => byId.get(element.id) ?? element);
};

describe("groups", () => {
  it("groups the selection with its label, on the top one's layer", () => {
    const elements = make();
    const ids = new Set(["a", "c"]);
    expect(canGroup(elements, ids, null)).toBe(true);
    const grouped = apply(elements, groupSelected(elements, ids, null));
    const label = grouped.find(({ type }) => type === "text")!;
    const [groupId] = grouped.find(({ id }) => id === "a")!.groupIds;
    expect(groupId).toBeTruthy();
    expect(grouped.find(({ id }) => id === "c")!.groupIds).toEqual([groupId]);
    expect(label.groupIds).toEqual([groupId]);
    expect(grouped.find(({ id }) => id === "b")!.groupIds).toEqual([]);
    // b is now below the group
    const order = [...grouped]
      .sort((x, y) => (x.index! < y.index! ? -1 : 1))
      .map(({ id }) => id);
    expect(order.indexOf("b")).toBeLessThan(order.indexOf("a"));
    // one group already: nothing to group, but to ungroup
    expect(canGroup(grouped, ids, null)).toBe(false);
    expect(canUngroup(grouped, ids, null)).toBe(true);
    const ungrouped = apply(grouped, ungroupSelected(grouped, ids, null));
    expect(ungrouped.every(({ groupIds }) => !groupIds.length)).toBe(true);
  });

  it("selects whole groups, and edits inside one", () => {
    const elements = make().map((element) =>
      element.id === "a"
        ? { ...element, groupIds: ["inner", "outer"] }
        : element.id === "b"
        ? { ...element, groupIds: ["inner", "outer"] }
        : element.id === "c"
        ? { ...element, groupIds: ["outer"] }
        : element,
    );
    // a tap on a selects the outer group (the label goes with its shape)
    expect(selectGroups(elements, new Set(["a"]), null)).toEqual({
      ids: new Set(["a", "b", "c"]),
      editingGroupId: null,
    });
    // a double tap edits the outer group: a tap there selects the inner one
    const a = elements.find(({ id }) => id === "a")!;
    expect(getGroupToEdit(a, null)).toBe("outer");
    expect(selectGroups(elements, new Set(["c"]), "outer")).toEqual({
      ids: new Set(["c"]),
      editingGroupId: "outer",
    });
    expect(selectGroups(elements, new Set(["a"]), "outer").ids).toEqual(
      new Set(["a", "b"]),
    );
    // nothing selected ends the editing
    expect(selectGroups(elements, new Set(), "outer").editingGroupId).toBe(
      null,
    );
    // taking one out while adding takes its group out
    expect(
      deselectGroups(
        elements,
        new Set(["a", "b", "c"]),
        new Set(["b", "c"]),
        null,
      ),
    ).toEqual(new Set());
  });
});
