// M01: Mermaid to diagram, by the website's converter. It needs no Mermaid
// and no WebView: Pele lays the diagram out as SVG, which a pure-JS DOM
// (linkedom) parses, and the converter turns into elements, offline.
import { normalizeInputColor } from "@excalidraw/common";
import { convertToExcalidrawElements, measureText } from "@excalidraw/element";
import { parseMermaidToExcalidraw } from "@excalidraw/mermaid-to-excalidraw";
import { DOMParser } from "linkedom";

import type { ExcalidrawElement } from "@excalidraw/element/types";

import type { StoredFile } from "./storage/notes";

/**
 * The little of a browser's `document` the converter asks for, and only
 * while it runs: a textarea that decodes character codes (`&#9829;`), a
 * canvas that measures text with the app's fonts, a div that checks colours.
 */
const DOCUMENT = {
  createElement: (tag: string) => {
    if (tag === "canvas") {
      return {
        getContext: () => ({
          font: "",
          fillStyle: "#000000",
          measureText(text: string) {
            // (the app's fonts have no bold or italic of their own)
            const font = this.font.replace(/^((italic|bold) )+/, "");
            return {
              width: measureText(text, font as never, 1 as never).width,
            };
          },
        }),
      };
    }
    if (tag === "div") {
      let color = "";
      return {
        style: {
          get color() {
            return color;
          },
          set color(value: string) {
            color = value ? normalizeInputColor(value) ?? "" : "";
          },
        },
      };
    }
    let value = "";
    return {
      set innerHTML(html: string) {
        value = html
          .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(+code))
          .replace(/&#x([\da-f]+);/gi, (_, code) =>
            String.fromCodePoint(parseInt(code, 16)),
          )
          .replace(
            /&(quot|amp|lt|gt|apos|nbsp);/g,
            (_, name: keyof typeof NAMED) => NAMED[name],
          );
      },
      get value() {
        return value;
      },
    };
  },
};

const NAMED = {
  quot: '"',
  amp: "&",
  lt: "<",
  gt: ">",
  apos: "'",
  nbsp: " ",
};

/** one at a time, as `document` is lent for the run */
let running: Promise<unknown> = Promise.resolve();

/**
 * The elements of a Mermaid diagram (new ids, at 0, 0), with the files of
 * those it can only show as a picture. Throws if the text isn't a diagram.
 */
export const mermaidToElements = (
  text: string,
): Promise<{
  elements: ExcalidrawElement[];
  files: { id: string; file: StoredFile }[];
}> => {
  const run = running.then(async () => {
    const global = globalThis as Record<string, unknown>;
    const had = { DOMParser: global.DOMParser, document: global.document };
    global.DOMParser ??= DOMParser;
    global.document ??= DOCUMENT;
    try {
      const { elements, files } = await parseMermaidToExcalidraw(text);
      return {
        elements: convertToExcalidrawElements(elements, {
          regenerateIds: true,
        }) as ExcalidrawElement[],
        files: Object.values(
          (files ?? {}) as Record<
            string,
            { id: string; mimeType: string; dataURL: string }
          >,
        ).map(({ id, mimeType, dataURL }) => ({
          id,
          file: toFile(mimeType, dataURL),
        })),
      };
    } finally {
      // (React Native's libraries tell the web from Android by these)
      if (had.DOMParser === undefined) {
        delete global.DOMParser;
      }
      if (had.document === undefined) {
        delete global.document;
      }
    }
  });
  running = run.catch(() => {});
  return run;
};

/** a data URL's bytes; an SVG stays text */
const toFile = (mimeType: string, dataURL: string): StoredFile => {
  const [head, data] = dataURL.split(",");
  const text = head.includes(";base64") ? atob(data) : decodeURIComponent(data);
  return {
    mimeType,
    bytes: head.includes(";base64")
      ? Uint8Array.from(text, (char) => char.charCodeAt(0))
      : new TextEncoder().encode(text),
  };
};
