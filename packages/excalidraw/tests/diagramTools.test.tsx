import React from "react";

import { KEYS } from "@excalidraw/common";
import { pointFrom } from "@excalidraw/math";

import type { ExcalidrawArrowElement } from "@excalidraw/element/types";

import { Excalidraw } from "../index";
import { serializeAsJSON } from "../data/json";

import { API } from "./helpers/api";
import { Keyboard } from "./helpers/ui";
import {
  GlobalTestState,
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "./test-utils";

const { h } = window;

const arrows = () =>
  h.elements.filter(
    (element) => element.type === "arrow" && !element.isDeleted,
  ) as ExcalidrawArrowElement[];

const drag = (
  pointerType: string,
  [x1, y1]: [number, number],
  [x2, y2]: [number, number],
) => {
  const pointer = { pointerId: 1, pointerType, button: 0 };
  const canvas = GlobalTestState.interactiveCanvas;
  fireEvent.pointerDown(canvas, { ...pointer, clientX: x1, clientY: y1 });
  for (const progress of [0.25, 0.5, 0.75, 1]) {
    fireEvent.pointerMove(canvas, {
      ...pointer,
      clientX: x1 + (x2 - x1) * progress,
      clientY: y1 + (y2 - y1) * progress,
    });
  }
  fireEvent.pointerUp(canvas, { ...pointer, clientX: x2, clientY: y2 });
};

const setShapes = () =>
  API.setElements(
    [
      { id: "A", x: 0 },
      { id: "B", x: 400 },
    ].map(({ id, x }) =>
      API.createElement({
        type: "rectangle",
        id,
        x,
        y: 0,
        width: 100,
        height: 100,
        backgroundColor: "#ffffff",
      }),
    ),
  );

const pickTool = (type: string) =>
  fireEvent.click(screen.getByTestId(`toolbar-${type}`));

const isActive = (type: string) =>
  screen.getByTestId(`toolbar-${type}`).getAttribute("aria-pressed") === "true";

const expectNothingSelected = () => {
  expect(h.state.selectedElementIds).toEqual({});
  expect(h.state.selectedLinearElement).toBeNull();
  expect(h.state.newElement).toBeNull();
  expect(h.state.multiElement).toBeNull();
};

describe("diagram tools", () => {
  describe("on", () => {
    beforeEach(async () => {
      localStorage.clear();
      await render(<Excalidraw diagramTools handleKeyboardGlobally />);
      setShapes();
    });

    it.each(["mouse", "pen", "touch"])(
      "keeps the arrow tool after connecting two shapes with a %s",
      (pointerType) => {
        pickTool("arrow");
        drag(pointerType, [105, 30], [395, 30]);

        expect(arrows()).toHaveLength(1);
        expect(arrows()[0].startBinding?.elementId).toBe("A");
        expect(arrows()[0].endBinding?.elementId).toBe("B");
        expect(h.state.activeTool.type).toBe("arrow");
        // the padlock is the user's own setting
        expect(h.state.activeTool.locked).toBe(false);
        expectNothingSelected();

        // starts right on the end of the previous one
        const { x, y, points } = arrows()[0];
        const end = [x + points[1][0], y + points[1][1]] as [number, number];
        drag(pointerType, end, [250, 300]);

        expect(arrows()).toHaveLength(2);
        expect(arrows()[0]).toMatchObject({ x, y, points });
        expect(h.state.activeTool.type).toBe("arrow");
        expectNothingSelected();
      },
    );

    it("keeps the arrow tool after a loose arrow, and after one placed by clicks", () => {
      pickTool("arrow");
      drag("mouse", [150, 300], [300, 300]);
      expect(h.state.activeTool.type).toBe("arrow");

      drag("mouse", [150, 400], [150, 400]);
      expect(h.state.multiElement).not.toBeNull();
      drag("mouse", [300, 400], [300, 400]);
      Keyboard.keyPress(KEYS.ENTER);

      expect(arrows()).toHaveLength(2);
      expect(h.state.activeTool.type).toBe("arrow");
      expectNothingSelected();
    });

    it.each([
      ["Escape", () => Keyboard.keyPress(KEYS.ESCAPE), "selection"],
      ["V", () => Keyboard.keyPress(KEYS.V), "selection"],
      ["another tool", () => pickTool("rectangle"), "rectangle"],
    ])("leaves the arrow tool with %s", (_, leave, type) => {
      pickTool("arrow");
      drag("pen", [105, 30], [395, 30]);
      leave();
      expect(h.state.activeTool.type).toBe(type);
    });

    it("still switches to the selection after other shapes", () => {
      pickTool("rectangle");
      drag("mouse", [150, 200], [250, 300]);
      expect(h.state.activeTool.type).toBe("selection");
    });

    it("draws double-sided arrows until the arrow tool is picked", () => {
      pickTool("arrow-double");
      expect(isActive("arrow-double")).toBe(true);
      expect(isActive("arrow")).toBe(false);

      drag("pen", [105, 30], [395, 30]);
      drag("pen", [105, 60], [395, 60]);
      expect(isActive("arrow-double")).toBe(true);

      pickTool("arrow");
      expect(isActive("arrow-double")).toBe(false);
      expect(isActive("arrow")).toBe(true);
      drag("pen", [105, 90], [395, 90]);

      expect(
        arrows().map(({ startArrowhead, endArrowhead }) => [
          startArrowhead,
          endArrowhead,
        ]),
      ).toEqual([
        ["arrow", "arrow"],
        ["arrow", "arrow"],
        [null, "arrow"],
      ]);
    });

    it("picks the normal arrow with A, also from the double-sided one", () => {
      pickTool("arrow-double");
      const { currentItemArrowType } = h.state;
      Keyboard.keyPress(KEYS.A);

      expect(isActive("arrow")).toBe(true);
      expect(isActive("arrow-double")).toBe(false);
      expect(h.state.currentItemArrowType).toBe(currentItemArrowType);
    });

    it("goes back to the double-sided arrow from the eraser", () => {
      pickTool("arrow-double");
      Keyboard.keyPress(KEYS.E);
      expect(isActive("arrow-double")).toBe(false);
      Keyboard.keyPress(KEYS.E);
      expect(isActive("arrow-double")).toBe(true);
    });

    it("keeps the double-sided state out of what's saved", () => {
      const before = JSON.stringify(h.state);
      pickTool("arrow-double");
      drag("pen", [105, 30], [395, 30]);

      expect(h.state.currentItemStartArrowhead).toBeNull();
      expect(h.state.currentItemEndArrowhead).toBe("arrow");
      expect(Object.keys(h.state)).toEqual(Object.keys(JSON.parse(before)));
      expect(serializeAsJSON([], h.state, h.app.files, "local")).not.toContain(
        "ouble",
      );
    });

    it("changes the heads of the double-sided arrow in the panel", () => {
      pickTool("arrow-double");
      act(() => {
        h.app.actionManager.executeAction(
          h.app.actionManager.actions.changeArrowhead,
          "ui",
          { position: "start", type: "triangle" },
        );
      });
      drag("pen", [105, 30], [395, 30]);
      expect(arrows()[0].startArrowhead).toBe("triangle");
      expect(arrows()[0].endArrowhead).toBe("arrow");

      pickTool("arrow");
      drag("pen", [105, 60], [395, 60]);
      expect(arrows()[1].startArrowhead).toBeNull();
    });

    it("has the lasso next to the selection, once", () => {
      expect(
        screen
          .getByTestId("toolbar-selection")
          .compareDocumentPosition(screen.getByTestId("toolbar-lasso")) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      pickTool("lasso");
      expect(isActive("lasso")).toBe(true);
      expect(isActive("selection")).toBe(false);

      pickTool("selection");
      // clicking it again doesn't switch to the lasso, which has its button
      fireEvent.click(screen.getByTestId("toolbar-selection"), { detail: 1 });
      expect(h.state.activeTool.type).toBe("selection");
    });

    it.each(["mouse", "pen", "touch"])(
      "lassos whole groups, arrows and handwriting with a %s",
      (pointerType) => {
        const rectangle = (id: string, x: number) =>
          API.createElement({
            type: "rectangle",
            id,
            x,
            y: 100,
            width: 40,
            height: 40,
            groupIds: ["group"],
          });
        API.setElements([
          rectangle("A", 100),
          rectangle("B", 160),
          API.createElement({
            type: "arrow",
            id: "arrow",
            x: 110,
            y: 170,
            width: 60,
            height: 10,
            points: [pointFrom(0, 0), pointFrom(60, 10)],
          }),
          API.createElement({
            type: "freedraw",
            id: "draw",
            x: 110,
            y: 190,
            width: 60,
            height: 10,
            points: [pointFrom(0, 0), pointFrom(30, 10), pointFrom(60, 0)],
          }),
          API.createElement({
            type: "rectangle",
            id: "outside",
            x: 500,
            y: 500,
          }),
        ]);
        // (only elements in the viewport are lassoed)
        API.setAppState({ width: 1000, height: 800 });
        pickTool("lasso");

        const pointer = { pointerId: 1, pointerType, button: 0 };
        const canvas = GlobalTestState.interactiveCanvas;
        fireEvent.pointerDown(canvas, { ...pointer, clientX: 80, clientY: 80 });
        for (const [clientX, clientY] of [
          [230, 80],
          [230, 230],
          [80, 230],
          [80, 85],
        ]) {
          fireEvent.pointerMove(canvas, { ...pointer, clientX, clientY });
        }
        fireEvent.pointerUp(canvas, { ...pointer, clientX: 80, clientY: 85 });

        expect(Object.keys(h.state.selectedElementIds).sort()).toEqual([
          "A",
          "B",
          "arrow",
          "draw",
        ]);
        expect(h.state.selectedGroupIds).toEqual({ group: true });
      },
    );
  });

  describe("Shift+D", () => {
    const pressShiftD = (key = "D", target?: HTMLElement) =>
      Keyboard.withModifierKeys({ shift: true }, () =>
        Keyboard.keyPress(key, target),
      );

    // "d" is what CapsLock and Shift give
    it.each(["D", "d"])(
      "picks the double-sided arrow with diagram tools (%s)",
      async (key) => {
        await render(<Excalidraw diagramTools handleKeyboardGlobally />);

        pressShiftD(key);
        expect(h.state.activeTool.type).toBe("arrow");
        expect(isActive("arrow-double")).toBe(true);
        expect(isActive("arrow")).toBe(false);

        // pressing it again keeps it
        pressShiftD(key);
        expect(isActive("arrow-double")).toBe(true);

        const button = screen.getByTestId("toolbar-arrow-double");
        expect(button.getAttribute("aria-keyshortcuts")).toBe("Shift+D");
        expect(button.getAttribute("title")).toContain("Shift+D");
      },
    );

    it("leaves D to the diamond", async () => {
      await render(<Excalidraw diagramTools handleKeyboardGlobally />);

      Keyboard.keyPress("d");
      expect(h.state.activeTool.type).toBe("diamond");
    });

    it("does nothing without diagram tools", async () => {
      await render(<Excalidraw handleKeyboardGlobally />);

      pressShiftD();
      expect(h.state.activeTool.type).toBe("selection");
    });

    it("does nothing in view mode", async () => {
      await render(<Excalidraw diagramTools handleKeyboardGlobally />);
      API.setAppState({ viewModeEnabled: true });

      pressShiftD();
      expect(h.state.activeTool.type).toBe("selection");
    });

    it("is typed, not run, while editing text", async () => {
      await render(<Excalidraw diagramTools handleKeyboardGlobally />);
      pickTool("text");
      drag("mouse", [200, 200], [200, 200]);
      const editor = await waitFor(() => {
        const textarea = document.querySelector("textarea");
        expect(textarea).not.toBeNull();
        return textarea!;
      });

      pressShiftD("D", editor);

      expect(h.state.activeTool.type).not.toBe("arrow");
      expect(h.app.doubleArrow.isActive()).toBe(false);
    });
  });

  describe("off", () => {
    it("switches to the selection after an arrow, and has no extra buttons", async () => {
      await render(<Excalidraw handleKeyboardGlobally />);
      setShapes();
      expect(screen.queryByTestId("toolbar-lasso")).toBeNull();
      expect(screen.queryByTestId("toolbar-arrow-double")).toBeNull();

      pickTool("arrow");
      drag("mouse", [105, 30], [395, 30]);
      expect(h.state.activeTool.type).toBe("selection");
      expect(h.state.selectedElementIds).toEqual({ [arrows()[0].id]: true });
    });

    it("draws single-sided arrows once turned off", async () => {
      const { rerender } = await render(
        <Excalidraw diagramTools handleKeyboardGlobally />,
      );
      setShapes();
      pickTool("arrow-double");
      rerender(<Excalidraw handleKeyboardGlobally />);

      drag("mouse", [105, 30], [395, 30]);
      expect(arrows()[0].startArrowhead).toBeNull();
      expect(h.state.activeTool.type).toBe("selection");

      rerender(<Excalidraw diagramTools handleKeyboardGlobally />);
      act(() => h.app.setActiveTool({ type: "arrow" }));
      expect(isActive("arrow")).toBe(true);
    });
  });
});
