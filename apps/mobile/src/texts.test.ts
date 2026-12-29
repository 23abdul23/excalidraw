import { setCustomTextMetricsProvider } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { TEXT_LINE_HEIGHT, textToElement } from "./texts";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

describe("textToElement", () => {
  it("makes text where the page was tapped, sized to fit it", () => {
    const element = textToElement("Hi\nthere", { x: 100, y: 200 }, "#e03131");
    expect(element).toMatchObject({
      type: "text",
      text: "Hi\nthere",
      originalText: "Hi\nthere",
      x: 100,
      y: 200 - TEXT_LINE_HEIGHT / 2,
      width: 50,
      height: 2 * TEXT_LINE_HEIGHT,
      strokeColor: "#e03131",
      fontSize: 20,
      textAlign: "left",
      autoResize: true,
    });
  });

  it("makes nothing of blank text", () => {
    expect(textToElement(" \n ", { x: 0, y: 0 }, "#000")).toBeNull();
  });
});
