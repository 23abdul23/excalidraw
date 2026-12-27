import { EVENT } from "@excalidraw/common";

import type React from "react";

import type App from "./App";

/**
 * Keeps the hand that rests on the screen out of what the pen does. In pen
 * mode, while the pen is down, the canvas ignores touches: ones that land
 * during the press, and ones that were already resting when it started. An
 * ignored touch stays ignored until it lifts, also when the pen lifts first.
 *
 * Without a pen down, touches work as usual (e.g. two fingers to pan & zoom).
 * Nothing here is active until a pen is used.
 */
export class AppPalmRejection {
  private penPointerId: number | null = null;
  private ignoredTouches = new Set<number>();
  private removeListeners: (() => void) | null = null;

  constructor(
    private app: App,
    private dependencies: {
      /** drops the touches already down from the ongoing gesture, and
       * returns their pointer ids */
      releaseTouches: () => number[];
    },
  ) {}

  /** whether a pen is keeping touches out, or one of those is still down */
  isActive = () => this.penPointerId !== null || this.ignoredTouches.size > 0;

  hasIgnoredTouches = () => this.ignoredTouches.size > 0;

  /** To be called for every press on the canvas. Returns whether to ignore it. */
  handlePointerDown = (event: React.PointerEvent<HTMLElement>): boolean => {
    // the id is in use by a new press, whatever became of the previous one
    this.ignoredTouches.delete(event.pointerId);

    if (event.pointerType === "touch") {
      if (this.penPointerId === null || !this.app.state.penMode) {
        return false;
      }
      this.ignoredTouches.add(event.pointerId);
      return true;
    }

    const { penMode, penDetected } = this.app.state;
    // (the very first pen press is the one that turns pen mode on)
    if (event.pointerType === "pen" && (penMode || !penDetected)) {
      this.penPointerId = event.pointerId;
      for (const pointerId of this.dependencies.releaseTouches()) {
        this.ignoredTouches.add(pointerId);
      }
      this.addListeners();
    }
    return false;
  };

  reset = () => {
    this.penPointerId = null;
    this.ignoredTouches.clear();
    this.removeListeners?.();
    this.removeListeners = null;
  };

  private addListeners = () => {
    if (this.removeListeners) {
      return;
    }
    const { ownerWindow } = this.app;

    // The pen's gesture listens on the window for any pointer, so the rest of
    // an ignored touch is stopped here, before it reaches anything.
    const onPointerMove = (event: PointerEvent) => {
      if (this.ignoredTouches.has(event.pointerId)) {
        event.stopPropagation();
      }
    };
    const onPointerEnd = (event: PointerEvent) => {
      if (this.ignoredTouches.delete(event.pointerId)) {
        event.stopPropagation();
      } else if (event.pointerId === this.penPointerId) {
        this.penPointerId = null;
      }
      if (!this.isActive()) {
        this.reset();
      }
    };

    ownerWindow.addEventListener(EVENT.POINTER_MOVE, onPointerMove, true);
    ownerWindow.addEventListener(EVENT.POINTER_UP, onPointerEnd, true);
    ownerWindow.addEventListener(EVENT.POINTER_CANCEL, onPointerEnd, true);
    // the pointers' end may never arrive
    ownerWindow.addEventListener(EVENT.BLUR, this.reset);
    this.removeListeners = () => {
      ownerWindow.removeEventListener(EVENT.POINTER_MOVE, onPointerMove, true);
      ownerWindow.removeEventListener(EVENT.POINTER_UP, onPointerEnd, true);
      ownerWindow.removeEventListener(EVENT.POINTER_CANCEL, onPointerEnd, true);
      ownerWindow.removeEventListener(EVENT.BLUR, this.reset);
    };
  };
}
