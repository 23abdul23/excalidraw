import { setCustomTextMetricsProvider } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { getChartChoices, toChart } from "./charts";
import { placePasted } from "./clipboard";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

describe("charts", () => {
  it("offers charts for pasted cells, and makes one", () => {
    const choices = getChartChoices("Month\tSales\nJan\t10\nFeb\t20\nMar\t15");
    expect(choices.map(({ type }) => type)).toContain("bar");
    const bar = choices.find(({ type }) => type === "bar")!;
    const elements = toChart(bar.type, bar.spreadsheet);
    expect(elements.length).toBeGreaterThan(3);
    // placed as pasted elements: new, centred on the point
    const { added, skipped } = placePasted(elements, { x: 500, y: 500 });
    expect(skipped).toBe(0);
    expect(added).toHaveLength(elements.length);
  });

  it("offers none for other text", () => {
    expect(getChartChoices("hello there")).toEqual([]);
  });
});
