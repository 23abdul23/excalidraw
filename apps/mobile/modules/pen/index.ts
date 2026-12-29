import { requireNativeModule, requireNativeView } from "expo";

import type { Ref } from "react";
import type { NativeSyntheticEvent, ViewProps } from "react-native";

export type PenStroke = {
  id: number;
  /** x, y and pressure of each point, in page coordinates */
  points: number[];
  /** made with the eraser, or the eraser end of the pen */
  erase: boolean;
};

/** where the page is in the view, in dp */
export type PagePosition = {
  x: number;
  y: number;
  scale: number;
  isMoving: boolean;
};

/** in the "point" mode, in page coordinates */
export type PenPoint = {
  phase: "down" | "move" | "up" | "cancel" | "tap" | "longpress";
  x: number;
  y: number;
  /** a finger's tap; the rest is the pen's */
  isFinger: boolean;
  /** the pen's side button is held */
  isSideButton: boolean;
};

export type PenStats = {
  strokes: number;
  canceled: number;
  points: number;
  framesDrawn: number;
  framesMissed: number;
  worstGapMs: number;
  refreshRate: number;
};

export type PenViewRef = {
  /** To be called once a stroke is drawn, so that the pen's copy goes away. */
  release(strokeId: number): Promise<void>;
  /** Moves the page to this position (in dp), within its limits. */
  show(x: number, y: number, scale: number): Promise<void>;
  stats(): Promise<PenStats>;
  resetStats(): Promise<void>;
};

export const PenView = requireNativeView<
  ViewProps & {
    ref?: Ref<PenViewRef>;
    brushWidth: number;
    pressurePen: boolean;
    /** #rrggbb */
    inkColor: string;
    eraser: boolean;
    eraserWidth: number;
    /** "ink" (default): the pen writes or erases; "point": it points, as for
     * selecting, and fingers tap too; "pan": the pen scrolls like a finger */
    mode?: "ink" | "point" | "pan";
    /** in the "ink" mode, one finger writes like the pen; two scroll and zoom */
    fingerDraws?: boolean;
    /** where one can scroll, in page coordinates */
    pageLeft: number;
    pageTop: number;
    pageWidth: number;
    pageHeight: number;
    /** the smallest zoom, 1 being 100% */
    minScale: number;
    onStroke: (event: NativeSyntheticEvent<PenStroke>) => void;
    /** when the pen comes down or lifts */
    onPenChange: (event: NativeSyntheticEvent<{ isDown: boolean }>) => void;
    /** only for a worklet: it's sent for every frame of a movement */
    onViewChange?: (event: PagePosition) => void;
    /** only for a worklet: the pen comes down or lifts, a finger taps, or
     * a finger or the pen with its side button is held still (in any mode) */
    onPoint?: (event: PenPoint) => void;
    /** only for a worklet: it's sent for every movement of the pen */
    onPointMove?: (event: PenPoint) => void;
    /** two or three fingers tapped together */
    onFingerTap?: (event: NativeSyntheticEvent<{ fingers: number }>) => void;
  }
>("Pen");

/** memory of the app in MB */
export const getMemory = (): Promise<{ total: number; graphics: number }> =>
  requireNativeModule("Pen").memory();

/** V12: a key pressed on a hardware keyboard */
export type KeyPress = {
  /** Android's name, as "KEYCODE_Z" */
  code: string;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
};

/** Calls `onKey` for each key pressed on a hardware keyboard; never for the
 * soft keyboard. Text fields still get the keys. */
export const addKeyListener = (onKey: (key: KeyPress) => void) =>
  requireNativeModule("Pen").addListener("onKey", onKey) as {
    remove: () => void;
  };

/** O08: the text on the system clipboard, or null */
export const getClipboardText = (): Promise<string | null> =>
  requireNativeModule("Pen").getClipboardText();

/** O08: puts text on the system clipboard */
export const setClipboardText = (text: string): Promise<void> =>
  requireNativeModule("Pen").setClipboardText(text);
