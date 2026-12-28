import React from "react";

import { Excalidraw } from "../index";

import { API } from "./helpers/api";
import { Keyboard } from "./helpers/ui";
import {
  GlobalTestState,
  fireEvent,
  render,
  screen,
  waitFor,
} from "./test-utils";

const { h } = window;

const press = (
  modifiers: Parameters<typeof Keyboard.withModifierKeys>[0],
  key: string,
  target?: HTMLElement,
) => Keyboard.withModifierKeys(modifiers, () => Keyboard.keyPress(key, target));

const pressShiftL = (key = "L", target?: HTMLElement) =>
  press({ shift: true }, key, target);

describe.each([
  ["normal mode", false],
  ["System Design mode", true],
])("lasso shortcut in %s", (_, diagramTools) => {
  beforeEach(async () => {
    localStorage.clear();
    await render(
      <Excalidraw diagramTools={diagramTools} handleKeyboardGlobally />,
    );
  });

  // "l" is what CapsLock and Shift give
  it.each(["L", "l"])("picks the lasso with Shift+%s", (key) => {
    pressShiftL(key);
    expect(h.state.activeTool.type).toBe("lasso");
    // the preferred tool of the selection shortcut is the user's own
    expect(h.state.preferredSelectionTool.type).toBe("selection");

    Keyboard.keyPress("v");
    expect(h.state.activeTool.type).toBe("selection");
  });

  it("picks the lasso while the lasso is the preferred tool", () => {
    API.setAppState({
      preferredSelectionTool: { type: "lasso", initialized: true },
    });
    pressShiftL();
    expect(h.state.activeTool.type).toBe("lasso");
  });

  it("picks the lasso from the laser", () => {
    Keyboard.keyPress("k");
    expect(h.state.activeTool.type).toBe("laser");

    pressShiftL();
    expect(h.state.activeTool.type).toBe("lasso");
  });

  it("leaves L to the line", () => {
    Keyboard.keyPress("l");
    expect(h.state.activeTool.type).toBe("line");
  });

  it("leaves Ctrl+Shift+L to the element lock", () => {
    const rectangle = API.createElement({ type: "rectangle" });
    API.setElements([rectangle]);
    API.setSelectedElements([rectangle]);

    fireEvent.keyDown(document, {
      key: "L",
      ctrlKey: true,
      shiftKey: true,
    });

    expect(h.elements[0].locked).toBe(true);
    expect(h.state.activeTool.type).toBe("selection");
  });

  it("is typed, not run, while editing text", async () => {
    Keyboard.keyPress("t");
    const canvas = GlobalTestState.interactiveCanvas;
    const pointer = { pointerId: 1, button: 0, clientX: 200, clientY: 200 };
    fireEvent.pointerDown(canvas, pointer);
    fireEvent.pointerUp(canvas, pointer);
    const editor = await waitFor(() => {
      const textarea = document.querySelector("textarea");
      expect(textarea).not.toBeNull();
      return textarea!;
    });

    pressShiftL("L", editor);
    expect(h.state.activeTool.type).not.toBe("lasso");
  });
});

describe("lasso shortcut hint", () => {
  it("is on the lasso button", async () => {
    localStorage.clear();
    await render(<Excalidraw diagramTools />);

    const button = screen.getByTestId("toolbar-lasso");
    expect(button.getAttribute("title")).toContain("Shift+L");
    expect(button.getAttribute("aria-keyshortcuts")).toBe("Shift+L");
    expect(button.parentElement?.textContent).toContain("⇧L");
  });
});
