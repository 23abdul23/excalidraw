import { describe, expect, it } from "vitest";

import { newElement, setCustomTextMetricsProvider } from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import { embedToElement, getOpenableLink, toEmbedLink } from "./embeds";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

describe("toEmbedLink", () => {
  it("takes a web address, with https if it has no scheme", () => {
    expect(toEmbedLink(" https://excalidraw.com/x ")).toBe(
      "https://excalidraw.com/x",
    );
    expect(toEmbedLink("youtube.com/watch?v=abc")).toBe(
      "https://youtube.com/watch?v=abc",
    );
    expect(toEmbedLink("http://example.org")).toBe("http://example.org");
  });

  it("refuses what isn't a web address", () => {
    expect(toEmbedLink("")).toBeNull();
    expect(toEmbedLink("two words")).toBeNull();
    // eslint-disable-next-line no-script-url
    expect(toEmbedLink("javascript:alert(1)")).toBeNull();
    expect(toEmbedLink("mailto:a@b.c")).toBeNull();
  });
});

describe("embedToElement", () => {
  it("makes the website's embed, at the engine's size for the page", () => {
    const link = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
    const embed = embedToElement(link, { x: 500, y: 500 });
    expect(embed).toMatchObject({
      type: "embeddable",
      link,
      strokeColor: "transparent",
      backgroundColor: "transparent",
      width: 560,
      height: 315,
      x: 500 - 280,
      y: 500 - 157.5,
    });
    expect(embed.roundness).not.toBeNull();
  });
});

describe("getOpenableLink", () => {
  it("opens only web addresses of embeds", () => {
    const embed = embedToElement("https://example.org", { x: 0, y: 0 });
    expect(getOpenableLink(embed)).toBe("https://example.org");
    const script = ["javascript", "alert(1)"].join(":");
    expect(getOpenableLink({ ...embed, link: script })).toBeNull();
    expect(getOpenableLink({ ...embed, link: null })).toBeNull();
    const box = {
      ...newElement({ type: "rectangle", x: 0, y: 0, width: 1, height: 1 }),
      link: "https://example.org",
    } as NonDeletedExcalidrawElement;
    expect(getOpenableLink(box)).toBeNull();
  });
});
