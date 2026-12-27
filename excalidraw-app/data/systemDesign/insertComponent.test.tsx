import { actionChangeBackgroundColor } from "@excalidraw/excalidraw/actions/actionProperties";
import {
  CaptureUpdateAction,
  Excalidraw,
  exportScene,
  restoreElements,
  serializeAsJSON,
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
import { pointFrom } from "@excalidraw/math";
import {
  getHoveredElementForBinding,
  getNonDeletedElements,
  hitElementItself,
  isBindableElement,
  isImageElement,
  validateFractionalIndices,
} from "@excalidraw/element";

import type { GlobalPoint } from "@excalidraw/math";
import type {
  ExcalidrawArrowElement,
  ExcalidrawElement,
  FileId,
} from "@excalidraw/element/types";

import { LocalData } from "../LocalData";

import removed from "./fixtures/removedComponents.json";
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
    const bodies = h.elements.filter(
      (element) => isBindableElement(element) && !isImageElement(element),
    );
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

    for (const element of alive()) {
      if (element.id !== frame.id) {
        expect(element.frameId).toBe(frame.id);
      }
    }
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

  it("registers the logo, also for copies and exports", async () => {
    insert("redis", 400, 400);
    const getImages = () =>
      alive().filter((element) => isImageElement(element));
    const [{ fileId }] = getImages();
    expect(Object.keys(h.app.files)).toEqual([fileId]);

    Keyboard.withModifierKeys({ ctrl: true }, () => Keyboard.keyPress("d"));
    expect(getImages().map((image) => image.fileId)).toEqual([fileId, fileId]);

    Keyboard.undo();
    Keyboard.undo();
    expect(getImages()).toEqual([]);
    Keyboard.redo();
    expect(getImages()).toHaveLength(1);
    expect(h.app.files[fileId!]).toBeTruthy();

    const saved = JSON.parse(
      serializeAsJSON(h.elements, h.state, h.app.files, "local"),
    );
    expect(saved.files[fileId!].dataURL).toBe(h.app.files[fileId!].dataURL);

    const svg = await exportScene({
      type: "svg",
      data: {
        elements: getNonDeletedElements(h.elements),
        files: h.app.files,
      },
      config: { skipInliningFonts: true },
    });
    expect(svg.querySelector("image")?.getAttribute("href")).toBe(
      h.app.files[fileId!].dataURL,
    );
  });

  describe.each(["mysql", "redis"] as const)("logo of %s", (id) => {
    const insertAndTapLogo = () => {
      insert(id, 400, 400, "Sessions");
      const body = getBody(id);
      const position = [body.x + body.width / 2, body.y + 64] as const;
      act(() => h.app.selection.clear());
      mouse.clickAt(...position);
      return { body, position };
    };

    it("selects the component, and edits the label on a double-click", () => {
      const { body, position } = insertAndTapLogo();
      expect(Object.keys(h.state.selectedGroupIds)).toEqual([...body.groupIds]);

      // the first one enters the group
      mouse.doubleClickAt(...position);
      expect(h.state.selectedElementIds).toEqual({ [body.id]: true });
      mouse.doubleClickAt(...position);

      expect(h.state.croppingElementId).toBe(null);
      expect(h.state.editingTextElement).toMatchObject({
        containerId: body.id,
        originalText: "Sessions",
      });
    });

    it("stays visible, and bindable through the body, when recolored", () => {
      const { body, position } = insertAndTapLogo();
      act(() => {
        h.app.actionManager.executeAction(actionChangeBackgroundColor, "api", {
          color: "#ffec99",
        });
      });

      const elements = getNonDeletedElements(h.elements);
      const image = elements.findIndex((element) => isImageElement(element));
      expect(elements[image - 1]).toMatchObject({
        type: "line",
        backgroundColor: "#ffec99",
        opacity: 100,
      });
      const covering = elements.slice(image + 1).filter(
        (element) =>
          element.opacity > 0 &&
          element.type !== "text" &&
          hitElementItself({
            point: pointFrom<GlobalPoint>(...position),
            element,
            threshold: 0,
            elementsMap: h.app.scene.getNonDeletedElementsMap(),
            overrideShouldTestInside: true,
          }),
      );
      expect(covering).toEqual([]);
      expect(
        getHoveredElementForBinding(
          pointFrom<GlobalPoint>(...position),
          h.app.scene.getNonDeletedElements(),
          h.app.scene.getNonDeletedElementsMap(),
          h.state.zoom,
        )?.id,
      ).toBe(body.id);
    });
  });

  it("restores a logo that is missing from the browser's storage", async () => {
    insert("redis", 400, 400);
    const { fileId } = h.elements.find((element) => isImageElement(element))!;
    const { loadedFiles, erroredFiles } = await LocalData.fileStorage.getFiles([
      fileId!,
      "unknown" as FileId,
    ]);
    expect(loadedFiles.map(({ id }) => id)).toEqual([fileId]);
    expect([...erroredFiles.keys()]).toEqual(["unknown"]);
  });

  it("opens and edits drawings with components that were removed", () => {
    const elements = restoreElements(removed.elements as any, null, {
      repairBindings: true,
      deleteInvisibleElements: true,
    });
    expect(elements.map(({ id }) => id)).toEqual(
      removed.elements.map(({ id }) => id),
    );
    API.setElements(elements);
    act(() => h.app.selection.clear());

    const body = getBody("mongodb" as SystemDesignComponentId);
    const boundary = getBody("boundary" as SystemDesignComponentId);
    const group = elements.filter(
      ({ groupIds }) => groupIds[0] === body.groupIds[0],
    );
    API.setSelectedElements([...getNonDeletedElements(group)]);
    Keyboard.keyPress("ArrowRight");
    expect(getBody("mongodb" as SystemDesignComponentId).x).toBeGreaterThan(
      elements.find(({ id }) => id === body.id)!.x - 1,
    );
    Keyboard.keyPress("Delete");
    expect(alive().map(({ id }) => id)).toEqual([
      boundary.id,
      boundary.boundElements![0].id,
    ]);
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
