import {
  CaptureUpdateAction,
  Excalidraw,
  restoreElements,
} from "@excalidraw/excalidraw";
import { API } from "@excalidraw/excalidraw/tests/helpers/api";
import { Keyboard, Pointer, UI } from "@excalidraw/excalidraw/tests/helpers/ui";
import {
  act,
  mockBoundingClientRect,
  render,
  restoreOriginalGetBoundingClientRect,
  unmountComponent,
} from "@excalidraw/excalidraw/tests/test-utils";
import {
  isBindableElement,
  validateFractionalIndices,
} from "@excalidraw/element";

import type {
  ExcalidrawArrowElement,
  ExcalidrawElement,
} from "@excalidraw/element/types";

import { SYSTEM_DESIGN_COMPONENTS } from "./components";
import { insertComponent } from "./insertComponent";

import type { SystemDesignComponentId } from "./components";

const { h } = window;
const mouse = new Pointer("mouse");

const insert = (
  id: SystemDesignComponentId,
  clientX: number,
  clientY: number,
  label: string = id,
) => {
  let inserted: boolean | undefined;
  act(() => {
    inserted = insertComponent(h.app, id, label, { clientX, clientY });
  });
  return inserted;
};

const getBody = (id: SystemDesignComponentId) =>
  h.elements.find(
    (element) =>
      element.customData?.systemDesign?.id === id && !element.isDeleted,
  )!;

const alive = () => h.elements.filter((element) => !element.isDeleted);

const connect = (from: ExcalidrawElement, to: ExcalidrawElement) => {
  UI.clickTool("arrow");
  mouse.reset();
  mouse.downAt(from.x + from.width - 10, from.y + from.height / 2);
  mouse.moveTo(from.x + from.width + 40, from.y + from.height / 2);
  mouse.moveTo(to.x + 10, to.y + to.height / 2);
  mouse.upAt(to.x + 10, to.y + to.height / 2);
  return () =>
    h.elements.find(
      (element) => element.type === "arrow",
    ) as ExcalidrawArrowElement;
};

/** the arrow's end, on the canvas */
const getEnd = ({ x, y, points }: ExcalidrawArrowElement) => {
  const [dx, dy] = points[points.length - 1];
  return [x + dx, y + dy];
};

describe("insertComponent", () => {
  beforeEach(async () => {
    localStorage.clear();
    unmountComponent();
    mouse.reset();
    mockBoundingClientRect({ width: 1200, height: 900 });
    await render(<Excalidraw handleKeyboardGlobally={true} />);
    API.setAppState({ width: 1200, height: 900 });
  });

  afterEach(() => {
    restoreOriginalGetBoundingClientRect();
  });

  it.each(SYSTEM_DESIGN_COMPONENTS.map(({ id }) => id))(
    "inserts and undoes %s in one step",
    (id) => {
      const existing = API.createElement({ type: "rectangle", id: "existing" });
      const deleted = API.createElement({
        type: "rectangle",
        id: "deleted",
        isDeleted: true,
      });
      API.updateScene({
        elements: [existing, deleted],
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      const before = JSON.stringify([
        h.elements.find((element) => element.id === "existing"),
        h.elements.find((element) => element.id === "deleted"),
      ]);
      const undoSteps = API.getUndoStack().length;

      expect(insert(id, 600, 400)).toBe(true);

      expect(alive().length).toBeGreaterThan(2);
      expect(API.getUndoStack().length).toBe(undoSteps + 1);
      expect(h.state.selectedElementIds[getBody(id).id]).toBe(true);
      validateFractionalIndices(h.elements, {
        shouldThrow: true,
        includeBoundTextValidation: true,
      });

      Keyboard.undo();

      expect(alive().map((element) => element.id)).toEqual(["existing"]);
      expect(
        JSON.stringify([
          h.elements.find((element) => element.id === "existing"),
          h.elements.find((element) => element.id === "deleted"),
        ]),
      ).toBe(before);

      Keyboard.redo();
      expect(getBody(id)).toBeTruthy();
    },
  );

  it("centers the component on the position", () => {
    API.setAppState({ scrollX: 50, scrollY: -30 });
    insert("load-balancer", 600, 400);
    const body = getBody("load-balancer");
    expect(body.x + body.width / 2).toBeCloseTo(550);
    expect(body.y + body.height / 2).toBeCloseTo(430);
  });

  it("gives every inserted copy its own ids and group", () => {
    insert("mysql", 300, 300);
    insert("mysql", 700, 300);

    expect(new Set(h.elements.map(({ id }) => id)).size).toBe(
      h.elements.length,
    );
    expect(new Set(h.elements.flatMap(({ groupIds }) => groupIds)).size).toBe(
      2,
    );
    const bodies = h.elements.filter((element) => isBindableElement(element));
    expect(bodies).toHaveLength(2);
    for (const body of bodies) {
      const [{ id }] = body.boundElements!;
      expect(h.elements.find((element) => element.id === id)).toMatchObject({
        containerId: body.id,
        groupIds: body.groupIds,
      });
    }
  });

  it("does nothing in view mode", () => {
    API.setAppState({ viewModeEnabled: true });
    expect(insert("mysql", 300, 300)).toBe(false);
    expect(h.elements).toEqual([]);
  });

  it("adds the component to the frame it's dropped in", () => {
    const frame = API.createElement({
      type: "frame",
      x: 100,
      y: 100,
      width: 600,
      height: 500,
    });
    API.setElements([frame]);

    insert("redis", 400, 350);
    insert("boundary", 400, 350);

    for (const element of alive()) {
      if (element.id !== frame.id) {
        expect(element.frameId).toBe(frame.id);
      }
    }
  });

  it("puts a boundary behind what it's placed around", () => {
    insert("redis", 600, 400);
    insert("boundary", 600, 400);

    expect(h.elements[0].id).toBe(getBody("boundary").id);
    act(() => h.app.selection.clear());

    mouse.clickAt(600, 440);
    expect(h.state.selectedElementIds[getBody("redis").id]).toBe(true);
    expect(h.state.selectedElementIds[getBody("boundary").id]).toBeFalsy();
  });

  it("selects the whole component on a tap inside", () => {
    insert("mysql", 400, 400);
    act(() => h.app.selection.clear());

    const pen = new Pointer("pen", 5);
    pen.clickAt(400, 430);

    expect(Object.keys(h.state.selectedGroupIds)).toEqual([
      ...getBody("mysql").groupIds,
    ]);
  });

  it("leaves the user's library alone", async () => {
    const before = await h.app.library.getLatestLibrary();
    insert("mysql", 300, 300);
    expect(await h.app.library.getLatestLibrary()).toEqual(before);
  });

  describe("connecting MySQL to Redis", () => {
    const setup = () => {
      insert("mysql", 250, 400, "MySQL");
      insert("redis", 750, 400, "Redis");
      return connect(getBody("mysql"), getBody("redis"));
    };

    it("binds the arrow to both bodies", () => {
      const getArrow = setup();
      const arrow = getArrow();

      expect(arrow.startBinding?.elementId).toBe(getBody("mysql").id);
      expect(arrow.endBinding?.elementId).toBe(getBody("redis").id);
      expect(getBody("mysql").boundElements).toContainEqual({
        id: arrow.id,
        type: "arrow",
      });
    });

    it("moves the arrow and all parts with the component", () => {
      const getArrow = setup();
      const [endX, endY] = getEnd(getArrow());
      const [groupId] = getBody("redis").groupIds;
      const getParts = () =>
        h.elements
          .filter((element) => element.groupIds.includes(groupId))
          .map(({ x, y }) => [x, y]);
      const before = getParts();
      act(() => h.app.selection.clear());

      mouse.reset();
      mouse.downAt(750, 430);
      mouse.moveTo(780, 480);
      mouse.moveTo(850, 530);
      mouse.upAt(850, 530);

      getParts().forEach(([x, y], index) => {
        expect(x - before[index][0]).toBeCloseTo(100);
        expect(y - before[index][1]).toBeCloseTo(100);
      });
      const [nextX, nextY] = getEnd(getArrow());
      expect(nextX - endX).toBeGreaterThan(50);
      expect(nextY - endY).toBeGreaterThan(50);
      expect(getArrow().endBinding?.elementId).toBe(getBody("redis").id);
      expect(getArrow().startBinding?.elementId).toBe(getBody("mysql").id);
    });

    it("keeps the arrow attached when the component is resized", () => {
      const getArrow = setup();
      const body = getBody("redis");
      const parts = h.elements.filter((element) =>
        element.groupIds.includes(body.groupIds[0]),
      );
      const { width } = body;
      const getEndRatio = () =>
        (getEnd(getArrow())[0] - getBody("redis").x) / getBody("redis").width;
      const endRatio = getEndRatio();

      UI.resize(parts, "nw", [-70, -50]);

      expect(getBody("redis").width).toBeGreaterThan(width + 20);
      // it still ends at the same spot of the body
      expect(getEndRatio()).toBeCloseTo(endRatio);
      expect(getArrow().endBinding?.elementId).toBe(body.id);
    });

    it("survives saving and reloading", () => {
      const getArrow = setup();
      const restored = restoreElements(
        JSON.parse(JSON.stringify(h.elements)),
        null,
        { repairBindings: true, deleteInvisibleElements: true },
      );

      expect(restored).toHaveLength(h.elements.length);
      const byId = new Map(restored.map((element) => [element.id, element]));
      expect(byId.get(getArrow().id)).toMatchObject({
        startBinding: getArrow().startBinding,
        endBinding: getArrow().endBinding,
        points: getArrow().points,
      });
      for (const element of h.elements) {
        const { x, y, width, height, groupIds, customData } = element;
        expect(byId.get(element.id)).toMatchObject({
          x,
          y,
          width,
          height,
          groupIds,
          isDeleted: false,
        });
        expect(byId.get(element.id)!.customData).toEqual(customData);
      }
      expect(byId.get(getBody("mysql").id)!.boundElements).toHaveLength(2);
    });
  });
});
