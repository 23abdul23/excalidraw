import { setCustomTextMetricsProvider } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { mermaidToElements } from "./mermaid";

setCustomTextMetricsProvider({
  getLineWidth: (text, font) => text.length * parseFloat(font) * 0.5,
});

describe("Mermaid to diagram", () => {
  it("makes elements of a flowchart, offline, without a browser", async () => {
    const { elements, files } = await mermaidToElements(
      "flowchart TD\n A[Start] --> B{Is it?}\n B -->|Yes| C[OK #9829;]",
    );
    const types = new Set(elements.map(({ type }) => type));
    expect(types).toEqual(new Set(["rectangle", "diamond", "arrow", "text"]));
    expect(
      elements.flatMap((element) =>
        element.type === "text" ? [element.text] : [],
      ),
    ).toEqual(expect.arrayContaining(["Start", "Is it?", "Yes", "OK ♥"]));
    expect(files).toEqual([]);
    // (nothing of a browser is left behind)
    expect("document" in globalThis).toBe(false);
    expect("DOMParser" in globalThis).toBe(false);
  });

  it("makes sequence, class and state diagrams", async () => {
    for (const text of [
      "sequenceDiagram\n Alice->>Bob: Hi",
      "classDiagram\n Animal <|-- Duck",
      "stateDiagram-v2\n [*] --> Still\n Still --> Moving",
    ]) {
      const { elements } = await mermaidToElements(text);
      expect([text, elements.some(({ type }) => type === "arrow")]).toEqual([
        text,
        true,
      ]);
    }
  });

  it("refuses what isn't a diagram", async () => {
    await expect(mermaidToElements("hello there")).rejects.toThrow();
  });
});
