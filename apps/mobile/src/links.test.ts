import { describe, expect, it, vi } from "vitest";

vi.mock("react-native-skia", () =>
  import("./testing/skia").then((skia) => skia.loadSkia()),
);

const { getBadge, getBadgeAt, getLinkedId, isWebLink, toElementLink, toLink } =
  await import("./links");

describe("links", () => {
  it("keeps web addresses, adding https", () => {
    expect(toLink(" excalidraw.com ")).toBe("https://excalidraw.com");
    expect(toLink("http://a.org/x?y=1")).toBe("http://a.org/x?y=1");
    expect(toLink("")).toBe("");
  });

  it("refuses what isn't http or https", () => {
    // eslint-disable-next-line no-script-url
    expect(toLink("javascript:alert(1)")).toBeNull();
    expect(toLink("file:///sdcard/x")).toBeNull();
    expect(toLink("intent://x#Intent;end")).toBeNull();
    expect(toLink("not a link")).toBeNull();
    // eslint-disable-next-line no-script-url
    expect(isWebLink("javascript:alert(1)")).toBe(false);
    expect(isWebLink("https://a.org")).toBe(true);
  });

  it("links to elements, the app's way and the website's", () => {
    const link = toElementLink("abc_1");
    expect(toLink(link)).toBe(link);
    expect(getLinkedId(link)).toBe("abc_1");
    expect(isWebLink(link)).toBe(false);
    expect(getLinkedId("https://excalidraw.com/#json=1?element=xyz")).toBe(
      "xyz",
    );
    expect(getLinkedId("https://a.org")).toBeNull();
  });

  it("puts the badge beyond the top right corner, turned with it", () => {
    expect(getBadge([0, 0, 100, 50], 0, 1)).toEqual({ x: 118, y: -18 });
    const turned = getBadge([0, 0, 100, 100], Math.PI, 1);
    expect(turned.x).toBeCloseTo(-18);
    expect(turned.y).toBeCloseTo(118);
  });

  it("finds the badge a tap is on, by the screen's size", () => {
    const badges = [
      {
        id: "a",
        bounds: [0, 0, 100, 50] as const,
        angle: 0,
        isElementLink: false,
      },
    ];
    expect(getBadgeAt(badges, 118, -18, 1)).toBe("a");
    expect(getBadgeAt(badges, 50, 25, 1)).toBeNull();
    // (at 200%, it is nearer on the page)
    expect(getBadgeAt(badges, 109, -9, 2)).toBe("a");
  });
});
