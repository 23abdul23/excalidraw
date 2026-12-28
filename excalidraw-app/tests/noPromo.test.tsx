import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@excalidraw/excalidraw/tests/test-utils";

import ExcalidrawApp from "../App";

const PROMO =
  /excalidraw\+|sign up|sign in|github|follow us|discord|youtube|documentation/i;

const externalLinks = () =>
  Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href^='http']"));

describe("no promotion in the app", () => {
  beforeEach(async () => {
    localStorage.clear();
    await render(<ExcalidrawApp />);
  });

  it("has none on the welcome screen", () => {
    expect(document.querySelector(".welcome-screen-center")).not.toBeNull();
    expect(document.querySelector(".ExcalidrawLogo")).toBeNull();
    expect(externalLinks()).toEqual([]);
    expect(document.body.textContent).not.toMatch(PROMO);
  });

  it("has none in the main menu, and keeps its other items", async () => {
    fireEvent.click(screen.getByTestId("main-menu-trigger"));
    const menu = await waitFor(() => screen.getByTestId("dropdown-menu"));

    expect(externalLinks()).toEqual([]);
    expect(menu.textContent).not.toMatch(PROMO);
    for (const id of [
      "load-button",
      "json-export-button",
      "image-export-button",
      "help-menu-item",
      "clear-canvas-button",
    ]) {
      expect(screen.queryByTestId(id)).not.toBeNull();
    }
  });

  it("has no external links in the help dialog", async () => {
    fireEvent.keyDown(document, { key: "?", shiftKey: true });
    await waitFor(() =>
      expect(document.querySelector(".HelpDialog")).not.toBeNull(),
    );

    expect(externalLinks()).toEqual([]);
  });
});
