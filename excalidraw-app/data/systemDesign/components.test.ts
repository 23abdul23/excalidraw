import {
  getHoveredElementForBinding,
  isBindableElement,
  isImageElement,
  isLineElement,
  isTextElement,
} from "@excalidraw/element";
import { arrayToMap } from "@excalidraw/common";
import { restoreElements } from "@excalidraw/excalidraw";
import { pointFrom } from "@excalidraw/math";

import type { GlobalPoint } from "@excalidraw/math";
import type {
  NonDeletedSceneElementsMap,
  Ordered,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import en from "../../../packages/excalidraw/locales/en.json";

import {
  SYSTEM_DESIGN_COMPONENTS,
  createComponentElements,
  getComponentFiles,
} from "./components";

const IDS = SYSTEM_DESIGN_COMPONENTS.map(({ id }) => id);

const bindable = (elements: ReturnType<typeof createComponentElements>) =>
  elements.filter(
    (element) => isBindableElement(element) && !isImageElement(element),
  );

/**
 * Bounds of the shapes as defined. `getCommonBounds` measures the hand-drawn
 * outline of lines instead, which differs with every element's random seed.
 */
const getExactBounds = (
  elements: ReturnType<typeof createComponentElements>,
) => {
  const points = elements.flatMap((element) =>
    (isLineElement(element)
      ? element.points
      : [
          [0, 0],
          [element.width, element.height],
        ]
    ).map(([x, y]) => [element.x + x, element.y + y]),
  );
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

const LOGO_IDS = ["mysql", "redis"] as const;

describe("system design components", () => {
  it("lists the agreed components once each", () => {
    expect(IDS).toEqual([
      "client",
      "mobile",
      "dns",
      "cdn",
      "load-balancer",
      "api-gateway",
      "server",
      "service",
      "worker",
      "database",
      "mysql",
      "redis",
      "cache",
      "object-storage",
      "message-queue",
    ]);
  });

  it("has a translated name and category for every component", () => {
    for (const { id, labelKey, category } of SYSTEM_DESIGN_COMPONENTS) {
      expect(labelKey).toBe(`systemDesign.components.${id}`);
      expect(en.systemDesign.components[id]).toBeTruthy();
      expect(en.systemDesign.categories[category]).toBeTruthy();
    }
  });

  describe.each(IDS)("%s", (id) => {
    it("is one tagged body with a bound label, lines and maybe a logo", () => {
      const elements = createComponentElements(id, "Label");
      const [body, ...others] = bindable(elements);

      expect(others).toEqual([]);
      expect(body.customData).toEqual({ systemDesign: { id, v: 1 } });

      const labels = elements.filter((element) => isTextElement(element));
      expect(labels).toHaveLength(1);
      expect(labels[0]).toMatchObject({
        originalText: "Label",
        containerId: body.id,
      });
      expect(body.boundElements).toEqual([{ id: labels[0].id, type: "text" }]);
      // a container's label comes right after it
      expect(elements.indexOf(labels[0])).toBe(elements.indexOf(body) + 1);

      for (const element of elements) {
        if (element !== body && element !== labels[0]) {
          expect(isLineElement(element) || isImageElement(element)).toBe(true);
          expect(element.customData).toBeUndefined();
        }
      }
    });

    it("is one group", () => {
      const elements = createComponentElements(id, "Label");
      const groups = new Set(elements.map(({ groupIds }) => groupIds.join()));

      expect(groups.size).toBe(1);
      expect(elements[0].groupIds).toHaveLength(1);
    });

    it("gets fresh ids on every call", () => {
      const all = [
        ...createComponentElements(id, "Label"),
        ...createComponentElements(id, "Label"),
      ];
      expect(new Set(all.map((element) => element.id)).size).toBe(all.length);
      const groupIds = new Set(all.flatMap((element) => element.groupIds));
      expect(groupIds.size).toBe(2);
    });

    it("has the advertised size", () => {
      const { width, height } = SYSTEM_DESIGN_COMPONENTS.find(
        (component) => component.id === id,
      )!;
      const [x1, y1, x2, y2] = getExactBounds(
        createComponentElements(id, "Label"),
      );
      expect(Math.abs(x2 - x1 - width)).toBeLessThan(4);
      expect(Math.abs(y2 - y1 - height)).toBeLessThan(4);
    });

    it("survives being saved and restored", () => {
      const elements = createComponentElements(id, "Label");
      const restored = restoreElements(
        JSON.parse(JSON.stringify(elements)),
        null,
        { repairBindings: true, deleteInvisibleElements: true },
      );

      expect(restored.map((element) => element.id)).toEqual(
        elements.map((element) => element.id),
      );
      restored.forEach((element, index) => {
        const { x, y, width, height, groupIds, customData, isDeleted } =
          elements[index];
        expect(element).toMatchObject({
          x,
          y,
          width,
          height,
          groupIds,
          isDeleted,
        });
        expect(element.customData).toEqual(customData);
      });
    });
  });

  it("only has files for the components with a logo", () => {
    for (const id of IDS) {
      const images = createComponentElements(id, "Label").filter((element) =>
        isImageElement(element),
      );
      const files = getComponentFiles(id);
      expect(images.map(({ fileId }) => fileId)).toEqual(
        Object.keys(files ?? {}),
      );
      expect(getComponentFiles(id)).toBe(files);
      expect(!!files).toBe((LOGO_IDS as readonly string[]).includes(id));
    }
  });

  describe.each(LOGO_IDS)("logo of %s", (id) => {
    it("is a PNG, which the dark theme doesn't invert", () => {
      const [file] = Object.values(getComponentFiles(id)!);
      expect(file.mimeType).toBe("image/png");
      expect(file.dataURL).toMatch(/^data:image\/png;base64,/);
    });

    it("isn't distorted", () => {
      const [file] = Object.values(getComponentFiles(id)!);
      const png = Buffer.from(file.dataURL.split(",")[1], "base64");
      for (const label of ["Label", "a\n".repeat(12)]) {
        const image = createComponentElements(id, label).find((element) =>
          isImageElement(element),
        )!;
        expect(image.width / image.height).toBeCloseTo(
          png.readUInt32BE(16) / png.readUInt32BE(20),
        );
      }
    });

    it("never takes an arrow from the body", () => {
      const elements = createComponentElements(
        id,
        "Label",
      ) as readonly Ordered<NonDeletedExcalidrawElement>[];
      const [body] = bindable(elements);
      let bound = 0;
      for (let x = -20; x <= body.width + 20; x += 2) {
        for (let y = -20; y <= body.height + 20; y += 2) {
          const hit = getHoveredElementForBinding(
            pointFrom<GlobalPoint>(x, y),
            elements,
            arrayToMap(elements) as NonDeletedSceneElementsMap,
            { value: 1 as any },
          );
          if (hit) {
            bound++;
            expect(hit.id).toBe(body.id);
          }
        }
      }
      expect(bound).toBeGreaterThan(1000);
    });
  });

  it("draws the decoration to fit a body that grew for a long label", () => {
    const getParts = (label: string) => {
      const elements = createComponentElements("message-queue", label);
      const [body] = bindable(elements);
      const [, , , bottom] = getExactBounds(
        elements.filter((element) => isLineElement(element)),
      );
      return { height: body.height, gapBelow: body.y + body.height - bottom };
    };
    const normal = getParts("Queue");
    const grown = getParts("a\n".repeat(12));

    expect(grown.height).toBeGreaterThan(normal.height);
    expect(grown.gapBelow).toBeCloseTo(normal.gapBelow);
  });
});
