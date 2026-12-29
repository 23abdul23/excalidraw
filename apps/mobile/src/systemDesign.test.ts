import {
  getCommonBounds,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";
import { describe, expect, it, vi } from "vitest";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

vi.mock("react-native", () => ({ I18nManager: {} }));

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const { COMPONENTS, getCategories, offsetRepeat, placeComponent } =
  await import("./systemDesign");

const byId = (id: string) => COMPONENTS.find((each) => each.id === id)!;

describe("the website's components", () => {
  it("has the 15 components in 5 categories, named in English", () => {
    expect(COMPONENTS).toHaveLength(15);
    const categories = getCategories();
    expect(categories.map(({ name }) => name)).toEqual([
      "Clients",
      "Network",
      "Compute",
      "Data",
      "Messaging",
    ]);
  });

  it("places one as a group, centred on the point, labelled", () => {
    const { elements, files } = placeComponent(byId("server"), {
      x: 500,
      y: 300,
    });
    const groups = new Set(elements.map(({ groupIds }) => groupIds.join()));
    expect(groups.size).toBe(1);
    const [left, top, right, bottom] = getCommonBounds(
      elements as NonDeletedExcalidrawElement[],
    );
    expect((left + right) / 2).toBeCloseTo(500, 0);
    expect((top + bottom) / 2).toBeCloseTo(300, 0);
    expect(elements.find((element) => element.type === "text")).toMatchObject({
      text: "Server",
    });
    // arrows bind to the body, which holds the label
    const body = elements.find(({ customData }) => customData?.systemDesign);
    expect(body?.boundElements?.[0].type).toBe("text");
    expect(files).toEqual([]);
  });

  it("goes above the topmost element, in its own order", () => {
    const top = placeComponent(byId("dns"), { x: 0, y: 0 }).elements.at(-1)!;
    const { elements } = placeComponent(byId("cache"), { x: 0, y: 0 }, top);
    const indices = elements.map(({ index }) => index!);
    expect(indices.every((index) => index > top.index!)).toBe(true);
    expect([...indices].sort()).toEqual(indices);
  });

  it("gives the logos of MySQL and Redis as PNG files", () => {
    const { elements, files } = placeComponent(byId("redis"), { x: 0, y: 0 });
    expect(files).toHaveLength(1);
    expect(files[0].file.mimeType).toBe("image/png");
    expect([...files[0].file.bytes.slice(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
    expect(
      elements.some(
        (element) => element.type === "image" && element.fileId === files[0].id,
      ),
    ).toBe(true);
  });

  it("shifts repeated placements as the website does", () => {
    expect(offsetRepeat({ x: 0, y: 0 }, 0)).toEqual({ x: 0, y: 0 });
    expect(offsetRepeat({ x: 0, y: 0 }, 1)).toEqual({ x: 32, y: 32 });
    expect(offsetRepeat({ x: 0, y: 0 }, 8)).toEqual({ x: 64, y: 0 });
  });
});
