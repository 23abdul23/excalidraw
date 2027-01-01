// X08: text at an arrow's tip. The website offers it to the text tool on
// hover (App.arrowText.ts); a tablet has no hover, so a selected arrow shows
// a "+T" knob past each free end. The text is placed and bound as the
// website does (engine getTextBindingForArrowEndpoint), so the arrow stays.
import {
  DEFAULT_ELEMENT_PROPS,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  getLineHeight,
} from "@excalidraw/common";
import {
  bindBindingElementToFixedPoint,
  getTextAnchorRatios,
  getTextBindingForArrowEndpoint,
  isArrowElement,
  LinearElementEditor,
  newTextElement,
} from "@excalidraw/element";
import { pointsEqual } from "@excalidraw/math";

import { HANDLE_SIZE } from "./selection";
import { onCopies } from "./labels";

import type { LabelChange } from "./labels";
import type {
  ElementsMap,
  ExcalidrawArrowElement,
  NonDeleted,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

type Elements = readonly NonDeletedExcalidrawElement[];

/** a free end of the selected arrow: its tip, and the way it points */
export type TipEnd = {
  startOrEnd: "start" | "end";
  x: number;
  y: number;
  dx: number;
  dy: number;
};

/** how far past the tip the knob is, in dp */
const KNOB_DISTANCE = 40;

/** The free ends of the one selected arrow, for its "+T" knobs: those the
 * website's text tool would offer (not bound, not locked, with a direction). */
export const getTipEnds = (
  selected: Elements,
  elementsMap: ElementsMap,
): TipEnd[] => {
  const [arrow] = selected;
  if (
    selected.length !== 1 ||
    !isArrowElement(arrow) ||
    arrow.locked ||
    arrow.points.length < 2
  ) {
    return [];
  }
  return (["end", "start"] as const).flatMap((startOrEnd) => {
    const last = arrow.points.length - 1;
    const [tip, next] = startOrEnd === "end" ? [last, last - 1] : [0, 1];
    if (
      arrow[startOrEnd === "end" ? "endBinding" : "startBinding"] ||
      pointsEqual(arrow.points[tip], arrow.points[next])
    ) {
      return [];
    }
    const [x, y] = LinearElementEditor.getPointAtIndexGlobalCoordinates(
      arrow,
      tip,
      elementsMap,
    );
    const [nx, ny] = LinearElementEditor.getPointAtIndexGlobalCoordinates(
      arrow,
      next,
      elementsMap,
    );
    const length = Math.hypot(x - nx, y - ny);
    return [{ startOrEnd, x, y, dx: (x - nx) / length, dy: (y - ny) / length }];
  });
};

/** Where a knob is on the page at this zoom: a fixed distance past its tip. */
export const getKnobPoint = (end: TipEnd, scale: number) => {
  "worklet";
  return {
    x: end.x + (end.dx * KNOB_DISTANCE) / scale,
    y: end.y + (end.dy * KNOB_DISTANCE) / scale,
  };
};

/** Which end's knob is at a point (touch-sized), if any. */
export const getTipKnobAt = (
  ends: readonly TipEnd[],
  x: number,
  y: number,
  scale: number,
): TipEnd["startOrEnd"] | null => {
  "worklet";
  for (const end of ends) {
    const knob = getKnobPoint(end, scale);
    if (Math.hypot(knob.x - x, knob.y - y) <= HANDLE_SIZE / scale) {
      return end.startOrEnd;
    }
  }
  return null;
};

/** the binding the website gives a text at this tip, for new default text */
const getBinding = (
  arrow: NonDeleted<ExcalidrawArrowElement>,
  startOrEnd: TipEnd["startOrEnd"],
  elementsMap: ElementsMap,
) =>
  getTextBindingForArrowEndpoint(
    arrow,
    startOrEnd,
    elementsMap,
    DEFAULT_ELEMENT_PROPS.strokeWidth,
  );

/** how wide the field is when it grows left or both ways, in page units */
const FIELD_WIDTH = 400;

/**
 * Where the field for the text goes (page units): its top left, its
 * alignment, and a width when it doesn't grow to the right; null if the
 * arrow has no free tip there.
 */
export const getTipTextBox = (
  arrow: NonDeletedExcalidrawElement,
  startOrEnd: TipEnd["startOrEnd"],
  elementsMap: ElementsMap,
) => {
  const binding =
    isArrowElement(arrow) && getBinding(arrow, startOrEnd, elementsMap);
  if (!binding) {
    return null;
  }
  const width = binding.textAlign === "left" ? undefined : FIELD_WIDTH;
  const ratios = getTextAnchorRatios(binding);
  return {
    x: binding.anchor[0] - ratios.x * (width ?? 0),
    y:
      binding.anchor[1] -
      ratios.y * DEFAULT_FONT_SIZE * getLineHeight(DEFAULT_FONT_FAMILY),
    width,
    textAlign: binding.textAlign,
  };
};

/**
 * A new text typed at the arrow's tip, bound to that end as the website
 * does (the side facing the arrow sits at the tip, so the arrow stays), in
 * the arrow's colour; nothing for only spaces.
 */
export const addTipText = (
  elements: Elements,
  arrowId: string,
  startOrEnd: TipEnd["startOrEnd"],
  typed: string,
): LabelChange =>
  onCopies(elements, (scene, ordered) => {
    const arrow = scene.getElement(arrowId) as NonDeletedExcalidrawElement;
    const binding =
      typed.trim() &&
      arrow &&
      isArrowElement(arrow) &&
      getBinding(arrow, startOrEnd, scene.getNonDeletedElementsMap());
    if (!arrow || !isArrowElement(arrow) || !binding) {
      return;
    }
    const text = newTextElement({
      text: typed,
      x: binding.anchor[0],
      y: binding.anchor[1],
      textAlign: binding.textAlign,
      verticalAlign: binding.verticalAlign,
      strokeColor: arrow.strokeColor,
      strokeWidth: DEFAULT_ELEMENT_PROPS.strokeWidth,
      fontSize: DEFAULT_FONT_SIZE,
      fontFamily: DEFAULT_FONT_FAMILY,
      frameId: arrow.frameId,
    });
    ordered.push(text);
    scene.insertElement(text);
    bindBindingElementToFixedPoint(
      arrow,
      text,
      startOrEnd,
      binding.fixedPoint,
      scene,
    );
  });
