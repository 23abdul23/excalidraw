import {
  getCommonBounds,
  isBindableElement,
  isLineElement,
  isTextElement,
} from "@excalidraw/element";
import { restoreElements } from "@excalidraw/excalidraw";

import en from "../../../packages/excalidraw/locales/en.json";

import {
  SYSTEM_DESIGN_COMPONENTS,
  createComponentElements,
} from "./components";

const IDS = SYSTEM_DESIGN_COMPONENTS.map(({ id }) => id);

const bindable = (elements: ReturnType<typeof createComponentElements>) =>
  elements.filter((element) => isBindableElement(element));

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
      "mongodb",
      "redis",
      "cache",
      "object-storage",
      "message-queue",
      "boundary",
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
    it("is one tagged body with a bound label, and lines only", () => {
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
          expect(isLineElement(element)).toBe(true);
          expect(element.customData).toBeUndefined();
        }
      }
    });

    it("is one group, unless it is a single shape", () => {
      const elements = createComponentElements(id, "Label");
      const groups = new Set(elements.map(({ groupIds }) => groupIds.join()));

      expect(groups.size).toBe(1);
      expect(elements[0].groupIds).toHaveLength(elements.length > 2 ? 1 : 0);
    });

    it("gets fresh ids on every call", () => {
      const all = [
        ...createComponentElements(id, "Label"),
        ...createComponentElements(id, "Label"),
      ];
      expect(new Set(all.map((element) => element.id)).size).toBe(all.length);
      const groupIds = new Set(all.flatMap((element) => element.groupIds));
      expect(groupIds.size).toBe(all.length > 4 ? 2 : 0);
    });

    it("has the advertised size", () => {
      const { width, height } = SYSTEM_DESIGN_COMPONENTS.find(
        (component) => component.id === id,
      )!;
      const [x1, y1, x2, y2] = getCommonBounds(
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

  it("draws the decoration to fit a body that grew for a long label", () => {
    const getParts = (label: string) => {
      const elements = createComponentElements("message-queue", label);
      const [body] = bindable(elements);
      const [, , , bottom] = getCommonBounds(
        elements.filter((element) => isLineElement(element)),
      );
      return { height: body.height, gapBelow: body.y + body.height - bottom };
    };
    const normal = getParts("Queue");
    const grown = getParts("a\n".repeat(12));

    expect(grown.height).toBeGreaterThan(normal.height);
    expect(grown.gapBelow).toBeCloseTo(normal.gapBelow, 0);
  });
});
