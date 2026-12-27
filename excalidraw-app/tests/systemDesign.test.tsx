import { vi } from "vitest";

import { getCommonBounds } from "@excalidraw/element";
import { serializeAsJSON } from "@excalidraw/excalidraw";
import { API } from "@excalidraw/excalidraw/tests/helpers/api";
import {
  GlobalTestState,
  act,
  fireEvent,
  mockBoundingClientRect,
  render,
  restoreOriginalGetBoundingClientRect,
  screen,
} from "@excalidraw/excalidraw/tests/test-utils";

import en from "../../packages/excalidraw/locales/en.json";
import ExcalidrawApp from "../App";
import { STORAGE_KEYS } from "../app_constants";
import { SYSTEM_DESIGN_COMPONENTS } from "../data/systemDesign/components";

const { h } = window;

const toggle = () => screen.getByTestId("system-design-toggle");
const component = (id: string) =>
  screen.getByTestId(`system-design-component-${id}`);
const queryComponent = (id: string) =>
  screen.queryByTestId(`system-design-component-${id}`);
const dragPreview = () => screen.queryByTestId("system-design-drag-preview");

const bodies = () =>
  h.elements.filter(
    (element) => !element.isDeleted && element.customData?.systemDesign,
  );

const center = ({
  x,
  y,
  width,
  height,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
}) => [x + width / 2, y + height / 2];

const renderApp = async ({ width = 1600, height = 1000 } = {}) => {
  mockBoundingClientRect({ width, height });
  await render(<ExcalidrawApp />);
  act(() => {
    h.app.refreshEditorInterface();
    // a refresh alone doesn't re-render
    h.setState({});
  });
};

/** `detail` tells a pointer's click from a keyboard's */
const tap = (id: string, pointerType = "mouse") => {
  const pointer = { pointerId: 5, pointerType, button: 0 };
  fireEvent.pointerDown(component(id), { ...pointer, clientX: 5, clientY: 5 });
  fireEvent.pointerUp(component(id), { ...pointer, clientX: 5, clientY: 5 });
  fireEvent.click(component(id), { detail: 1 });
};

const startDrag = (id: string, pointerType: string) => {
  const pointer = { pointerId: 5, pointerType, button: 0 };
  fireEvent.pointerDown(component(id), { ...pointer, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(component(id), {
    ...pointer,
    clientX: 300,
    clientY: 300,
  });
  return pointer;
};

describe("system design mode", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    restoreOriginalGetBoundingClientRect();
  });

  it("is off by default", async () => {
    await renderApp();

    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(toggle()).toHaveAccessibleName(en.systemDesign.mode);
    expect(queryComponent("client")).toBeNull();
    expect(document.querySelector(".excalidraw-app")).not.toHaveClass(
      "excalidraw-app--system-design",
    );
  });

  it("toggles without touching the scene, the history or the editor", async () => {
    await renderApp();
    API.setElements([
      API.createElement({ type: "rectangle", id: "A" }),
      API.createElement({ type: "ellipse", id: "B" }),
    ]);
    const { app } = h;
    const canvas = GlobalTestState.interactiveCanvas;
    const elements = JSON.stringify(h.elements);
    const undoStack = API.getUndoStack().length;

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    expect(component("client")).toBeVisible();

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(queryComponent("client")).toBeNull();

    expect(JSON.stringify(h.elements)).toBe(elements);
    expect(API.getUndoStack()).toHaveLength(undoStack);
    expect(h.app).toBe(app);
    expect(GlobalTestState.interactiveCanvas).toBe(canvas);
  });

  it("is remembered in this browser, and never exported", async () => {
    await renderApp();
    const exportScene = () =>
      serializeAsJSON(h.elements, h.state, h.app.files, "local");
    const before = exportScene();

    fireEvent.click(toggle());

    expect(localStorage.getItem(STORAGE_KEYS.LOCAL_STORAGE_EDITOR_MODE)).toBe(
      "system-design",
    );
    expect(exportScene()).toBe(before);
    expect(JSON.stringify(h.state)).not.toContain("system-design");
  });

  it("starts in the mode it was left in", async () => {
    localStorage.setItem(
      STORAGE_KEYS.LOCAL_STORAGE_EDITOR_MODE,
      "system-design",
    );
    await renderApp();

    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    expect(component("client")).toBeVisible();
  });

  it("offers every component, except in view mode", async () => {
    await renderApp();
    fireEvent.click(toggle());

    for (const { id } of SYSTEM_DESIGN_COMPONENTS) {
      expect(component(id)).toHaveAccessibleName(
        en.systemDesign.components[id],
      );
    }

    API.setAppState({ viewModeEnabled: true });
    expect(queryComponent("client")).toBeNull();
  });

  describe("placing", () => {
    beforeEach(async () => {
      await renderApp();
      fireEvent.click(toggle());
    });

    it.each(["mouse", "pen", "touch"])(
      "places on a tap with a %s, and shifts repeats",
      (pointerType) => {
        tap("database", pointerType);
        tap("database", pointerType);

        expect(bodies()).toHaveLength(2);
        const [first, second] = bodies().map(center);
        expect(second[0]).toBeGreaterThan(first[0]);
        expect(second[1]).toBeGreaterThan(first[1]);
        expect(API.getUndoStack()).toHaveLength(2);
      },
    );

    it("places from the keyboard, keeping the focus", () => {
      component("server").focus();
      // what the browser turns Enter and Space on a button into
      fireEvent.click(component("server"), { detail: 0 });

      expect(bodies()).toHaveLength(1);
      expect(component("server")).toHaveFocus();
    });

    it.each(["Enter", " "])("keeps %j from the editor's shortcuts", (key) => {
      const onKeyDown = vi.fn();
      document.addEventListener("keydown", onKeyDown);
      fireEvent.keyDown(component("server"), { key });
      document.removeEventListener("keydown", onKeyDown);

      expect(onKeyDown).not.toHaveBeenCalled();
    });

    it.each(["mouse", "pen", "touch"])(
      "drops at the pointer when dragged with a %s",
      (pointerType) => {
        const pointer = startDrag("service", pointerType);
        expect(dragPreview()).not.toBeNull();
        expect(bodies()).toHaveLength(0);

        fireEvent.pointerUp(GlobalTestState.interactiveCanvas, {
          ...pointer,
          clientX: 500,
          clientY: 400,
        });
        // a mouse released over the button it left fires a click as well
        fireEvent.click(component("service"), { detail: 1 });

        expect(dragPreview()).toBeNull();
        expect(bodies()).toHaveLength(1);
        // centered as a whole, decorations included
        const [x1, y1, x2, y2] = getCommonBounds(h.elements);
        expect((x1 + x2) / 2 + h.state.scrollX).toBeCloseTo(500, 0);
        expect((y1 + y2) / 2 + h.state.scrollY).toBeCloseTo(400, 0);
        expect(API.getUndoStack()).toHaveLength(1);
      },
    );

    it("places nothing when dropped back on the panel", () => {
      const pointer = startDrag("service", "pen");
      fireEvent.pointerUp(component("cache"), {
        ...pointer,
        clientX: 20,
        clientY: 20,
      });

      expect(dragPreview()).toBeNull();
      expect(bodies()).toHaveLength(0);
    });

    it.each([
      ["Escape", () => fireEvent.keyDown(document.body, { key: "Escape" })],
      [
        "a canceled pointer (the panel scrolls)",
        () =>
          fireEvent.pointerCancel(component("service"), {
            pointerId: 5,
            pointerType: "touch",
          }),
      ],
    ])("aborts the drag on %s", (_, abort) => {
      const pointer = startDrag("service", "touch");
      abort();
      expect(dragPreview()).toBeNull();

      fireEvent.pointerUp(GlobalTestState.interactiveCanvas, {
        ...pointer,
        clientX: 500,
        clientY: 400,
      });
      expect(bodies()).toHaveLength(0);
    });

    it("ignores another pointer during the drag", () => {
      const pointer = startDrag("service", "pen");
      const palm = { pointerId: 6, pointerType: "touch", button: 0 };
      fireEvent.pointerDown(component("cache"), palm);
      fireEvent.pointerUp(GlobalTestState.interactiveCanvas, {
        ...palm,
        clientX: 700,
        clientY: 700,
      });
      expect(bodies()).toHaveLength(0);

      fireEvent.pointerUp(GlobalTestState.interactiveCanvas, {
        ...pointer,
        clientX: 500,
        clientY: 400,
      });
      expect(bodies()).toHaveLength(1);
      expect(bodies()[0].customData?.systemDesign.id).toBe("service");
    });

    const drop = () =>
      fireEvent.pointerUp(GlobalTestState.interactiveCanvas, {
        ...startDrag("cache", "pen"),
        clientX: 500,
        clientY: 400,
      });

    it.each([
      ["a tap", () => tap("cache", "pen")],
      ["a drop", drop],
    ])("goes back to the pen after %s", (_, place) => {
      act(() => h.app.setActiveTool({ type: "freedraw" }));
      place();

      expect(bodies()).toHaveLength(1);
      expect(h.state.activeTool.type).toBe("freedraw");
      expect(h.state.selectedElementIds).toEqual({});
    });

    it.each([
      ["a tap", () => tap("cache", "pen")],
      ["a drop", drop],
    ])("selects the component after %s with another tool", (_, place) => {
      act(() => h.app.setActiveTool({ type: "rectangle" }));
      place();

      expect(h.state.activeTool.type).toBe("selection");
      expect(h.state.selectedElementIds[bodies()[0].id]).toBe(true);
    });
  });

  it("lists the components in a sidebar on a phone", async () => {
    await renderApp({ width: 400, height: 800 });
    expect(h.app.editorInterface.formFactor).toBe("phone");

    fireEvent.click(toggle());
    expect(h.state.openSidebar?.name).toBe("system-design");
    tap("client", "touch");
    expect(bodies()).toHaveLength(1);

    fireEvent.click(toggle());
    expect(h.state.openSidebar).toBeNull();
    expect(queryComponent("client")).toBeNull();
  });
});
