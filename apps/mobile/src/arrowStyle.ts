// R02 and R03: the type and heads of the selected arrows, as the website's
// "changeArrowType" and "changeArrowhead" actions (actionProperties.tsx,
// which lives in the UI package) do them.
import { ROUNDNESS } from "@excalidraw/common";
import {
  bindBindingElement,
  calculateFixedPointForElbowArrowBinding,
  isArrowElement,
  isElbowArrow,
  isLinearElement,
  LinearElementEditor,
  updateElbowArrowPoints,
  updateElbowArrowRoute,
} from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import { change } from "./transform";

import type { Zoom } from "@excalidraw/common";
import type {
  Arrowhead,
  ExcalidrawArrowElement,
  ExcalidrawBindableElement,
  ExcalidrawElbowArrowElement,
  ExcalidrawLinearElement,
  FixedPointBinding,
  NonDeleted,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { LocalPoint, Radians } from "@excalidraw/math";

type Elements = readonly NonDeletedExcalidrawElement[];
export type ArrowType = "sharp" | "round" | "elbow";

export const ARROW_TYPES: [ArrowType, string][] = [
  ["sharp", "Sharp"],
  ["round", "Curved"],
  ["elbow", "Elbow"],
];

/** the website's heads, in its picker's order; null is none */
export const ARROWHEADS: [Arrowhead | null, string][] = [
  [null, "None"],
  ["arrow", "Arrow"],
  ["triangle", "Triangle"],
  ["triangle_outline", "Triangle outline"],
  ["circle", "Circle"],
  ["circle_outline", "Circle outline"],
  ["diamond", "Diamond"],
  ["diamond_outline", "Diamond outline"],
  ["bar", "Bar"],
  ["cardinality_one", "One"],
  ["cardinality_many", "Many"],
  ["cardinality_one_or_many", "One or many"],
  ["cardinality_exactly_one", "Exactly one"],
  ["cardinality_zero_or_one", "Zero or one"],
  ["cardinality_zero_or_many", "Zero or many"],
];

const getArrowType = (arrow: ExcalidrawArrowElement): ArrowType =>
  arrow.elbowed ? "elbow" : arrow.roundness ? "round" : "sharp";

/** the selected arrows' type, if they all have the same; null without arrows */
export const getSelectedArrowType = (selected: Elements) => {
  const types = new Set(selected.filter(isArrowElement).map(getArrowType));
  return types.size === 1 ? [...types][0] : null;
};

/** the selected lines' and arrows' heads where they all agree; undefined
 * where they differ, or without lines */
export const getSelectedArrowheads = (selected: Elements) => {
  const lines = selected.filter(isLinearElement);
  const agree = (key: "startArrowhead" | "endArrowhead") =>
    lines.length && lines.every((line) => line[key] === lines[0][key])
      ? lines[0][key]
      : undefined;
  return { start: agree("startArrowhead"), end: agree("endArrowhead") };
};

const toElbowBinding = (
  arrow: NonDeleted<ExcalidrawElbowArrowElement>,
  binding: FixedPointBinding | null,
  bindable: ExcalidrawBindableElement | null | undefined,
  startOrEnd: "start" | "end",
  elementsMap: Parameters<typeof updateElbowArrowPoints>[1],
  zoom: Zoom,
): FixedPointBinding | null =>
  bindable && binding
    ? binding.mode === "inside"
      ? binding
      : {
          ...binding,
          ...calculateFixedPointForElbowArrowBinding(
            arrow,
            bindable,
            startOrEnd,
            elementsMap,
            zoom,
            true,
          ),
        }
    : null;

/** Copies of the selected arrows of another type, still bound. */
export const setArrowType = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  type: ArrowType,
  zoomValue: number,
) =>
  change(elements, selectedIds, (scene, selected) => {
    const zoom = { value: zoomValue } as Zoom;
    for (const el of selected) {
      if (!isArrowElement(el) || getArrowType(el) === type) {
        continue;
      }
      const elementsMap = scene.getNonDeletedElementsMap();
      const start = LinearElementEditor.getPointAtIndexGlobalCoordinates(
        el,
        0,
        elementsMap,
      );
      const end = LinearElementEditor.getPointAtIndexGlobalCoordinates(
        el,
        -1,
        elementsMap,
      );
      const isElbow = type === "elbow";
      const unturned = { ...el, x: start[0], y: start[1], angle: 0 as Radians };
      const wasElbow = el.elbowed;
      // (the type first: an elbow arrow given points routes them again)
      scene.mutateElement(
        el as ExcalidrawArrowElement,
        {
          x: isElbow ? start[0] : el.x,
          y: isElbow ? start[1] : el.y,
          roundness:
            type === "round" ? { type: ROUNDNESS.PROPORTIONAL_RADIUS } : null,
          elbowed: isElbow,
          angle: isElbow ? (0 as Radians) : el.angle,
        } as Partial<ExcalidrawArrowElement>,
      );
      if (isElbow || wasElbow) {
        scene.mutateElement(el, {
          points: [start, end].map((point) =>
            LinearElementEditor.pointFromAbsoluteCoords(
              unturned,
              point,
              elementsMap,
            ),
          ),
        });
      }
      const arrow = el as NonDeleted<ExcalidrawArrowElement>;
      const getBound = (binding: FixedPointBinding | null) =>
        binding &&
        (elementsMap.get(binding.elementId) as
          | NonDeleted<ExcalidrawBindableElement>
          | undefined);
      if (isElbowArrow(arrow)) {
        const startBinding = toElbowBinding(
          arrow,
          arrow.startBinding,
          getBound(arrow.startBinding),
          "start",
          elementsMap,
          zoom,
        );
        const endBinding = toElbowBinding(
          arrow,
          arrow.endBinding,
          getBound(arrow.endBinding),
          "end",
          elementsMap,
          zoom,
        );
        scene.mutateElement(arrow as ExcalidrawElbowArrowElement, {
          startBinding,
          endBinding,
          fixedSegments: null,
          ...updateElbowArrowPoints(
            { ...arrow, fixedSegments: null },
            elementsMap,
            {
              points: [start, end].map(
                (p): LocalPoint => pointFrom(p[0] - arrow.x, p[1] - arrow.y),
              ),
              startBinding,
              endBinding,
              fixedSegments: null,
            },
          ),
        });
        continue;
      }
      for (const side of ["start", "end"] as const) {
        const binding =
          side === "start" ? arrow.startBinding : arrow.endBinding;
        const bound = getBound(binding);
        if (binding && bound) {
          bindBindingElement(arrow, bound, binding.mode, side, scene, zoom);
        }
      }
    }
  });

/** Copies of the selected lines and arrows with this head at one end. */
export const setArrowhead = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  side: "start" | "end",
  head: Arrowhead | null,
) =>
  change(elements, selectedIds, (scene, selected) => {
    for (const el of selected) {
      if (isLinearElement(el)) {
        setHead(
          scene,
          el,
          side === "start" ? { startArrowhead: head } : { endArrowhead: head },
        );
      }
    }
  });

/** Copies of the selected lines and arrows with their heads swapped. */
export const swapArrowheads = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
) =>
  change(elements, selectedIds, (scene, selected) => {
    for (const el of selected) {
      if (isLinearElement(el) && el.startArrowhead !== el.endArrowhead) {
        setHead(scene, el, {
          startArrowhead: el.endArrowhead,
          endArrowhead: el.startArrowhead,
        });
      }
    }
  });

const setHead = (
  scene: Parameters<Parameters<typeof change>[2]>[0],
  el: ExcalidrawLinearElement,
  heads: Partial<
    Pick<ExcalidrawLinearElement, "startArrowhead" | "endArrowhead">
  >,
) => {
  if (
    Object.entries(heads).every(
      ([key, head]) => el[key as keyof typeof heads] === head,
    )
  ) {
    return;
  }
  scene.mutateElement(el, heads);
  if (isElbowArrow(el)) {
    scene.mutateElement(
      el,
      updateElbowArrowRoute(el, scene.getNonDeletedElementsMap()),
    );
  }
};
