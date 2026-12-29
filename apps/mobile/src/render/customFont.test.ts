import { getFontString } from "@excalidraw/common";
import { measureText } from "@excalidraw/element";
import { expect, it, vi } from "vitest";

vi.mock("react-native-skia", () =>
  import("../testing/skia").then((skia) => skia.loadSkia()),
);

await (await import("../testing/skia")).loadFonts();

// X03: a Google font is never downloaded: kept by name, drawn with Nunito
it("measures a font the app hasn't as Nunito", () => {
  const width = (fontFamily: number | string) =>
    measureText(
      "Hello world",
      getFontString({ fontSize: 20, fontFamily } as never),
      1.25 as never,
    ).width;
  expect(width("google:Roboto")).toBeGreaterThan(0);
  expect(width("google:Roboto")).toBeCloseTo(width(6));
});
