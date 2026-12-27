import type { Arrowhead } from "@excalidraw/element/types";

import { atom } from "../editor-jotai";

import type App from "./App";

export type DoubleArrowheads = {
  start: Arrowhead | null;
  end: Arrowhead | null;
};

/**
 * The double-sided arrow of `props.diagramTools`: the arrow tool, drawing with
 * arrowheads of its own.
 *
 * They're kept apart from the `currentItem*Arrowhead` of the app state, which
 * is saved, so that the user's normal arrow isn't left double-sided.
 */
export class AppDoubleArrow {
  /** the arrowheads to draw with, or null while the normal arrow is picked */
  atom = atom<DoubleArrowheads | null>(null);

  private arrowheads: DoubleArrowheads | null = null;

  constructor(private app: App) {}

  /** the double-sided arrow is the active tool */
  isActive = () => this.getArrowheads() !== null;

  /** the arrowheads to draw with, if the double-sided arrow is active */
  getArrowheads = () =>
    this.app.props.diagramTools && this.app.state.activeTool.type === "arrow"
      ? this.arrowheads
      : null;

  setArrowheads = (arrowheads: DoubleArrowheads | null) => {
    if (this.arrowheads !== arrowheads) {
      this.arrowheads = arrowheads;
      this.app.updateEditorAtom(this.atom, arrowheads);
    }
  };

  activate = () => {
    if (this.isActive()) {
      return;
    }
    const { currentItemStartArrowhead, currentItemEndArrowhead } =
      this.app.state;
    const end = currentItemEndArrowhead ?? "arrow";
    // (picks the normal arrow, see `setActiveTool`)
    this.app.setActiveTool({ type: "arrow" });
    this.setArrowheads({ start: currentItemStartArrowhead ?? end, end });
  };
}
