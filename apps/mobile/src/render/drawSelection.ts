import { PaintStyle, Skia } from "react-native-skia";

import { getFrame, getHandles, HANDLE_SIZE } from "../selection";

import type { SkCanvas, SkPicture } from "react-native-skia";

import type { HandleType, SelectionBox } from "../selection";

/**
 * the box being drawn to select, in page coordinates; or the loop of a lasso
 * (x, y, x, y...)
 */
export type SelectionDrag = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  loop: number[] | null;
};

/**
 * How the selected elements are being moved, resized or turned, and how
 * they look: a handle (or the whole selection, for "move") taken from
 * `start` to `point`.
 */
export type SelectionMove = {
  handle: HandleType | "move";
  start: { x: number; y: number };
  point: { x: number; y: number };
  frame: SelectionBox;
  keepRatio: boolean;
  fromCenter: boolean;
  pictures: SkPicture[];
};

/** Makes the canvas show a move as the engine will make it, about. */
const applyMove = (
  canvas: SkCanvas,
  { handle, start, point, frame, keepRatio, fromCenter }: SelectionMove,
) => {
  "worklet";
  const [left, top, right, bottom, angle] = frame;
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  if (handle === "move") {
    canvas.translate(point.x - start.x, point.y - start.y);
    return;
  }
  if (handle === "rotation") {
    const turn =
      Math.atan2(point.y - cy, point.x - cx) -
      Math.atan2(start.y - cy, start.x - cx);
    canvas.rotate((turn * 180) / Math.PI, cx, cy);
    return;
  }
  // in the frame's unturned coordinates
  const cos = Math.cos(-angle);
  const sin = Math.sin(-angle);
  const dx = point.x - start.x;
  const dy = point.y - start.y;
  const moveX = dx * cos - dy * sin;
  const moveY = dx * sin + dy * cos;
  const edgeX = handle.includes("w") ? left : right;
  const edgeY = handle.includes("n") ? top : bottom;
  // the other side stays, or the centre
  const anchorX = fromCenter ? cx : left + right - edgeX;
  const anchorY = fromCenter ? cy : top + bottom - edgeY;
  let scaleX =
    /[we]/.test(handle) && edgeX !== anchorX
      ? (edgeX + moveX - anchorX) / (edgeX - anchorX)
      : 1;
  let scaleY =
    /[ns]/.test(handle) && edgeY !== anchorY
      ? (edgeY + moveY - anchorY) / (edgeY - anchorY)
      : 1;
  if (keepRatio) {
    const ratio =
      handle.length === 2
        ? Math.max(Math.abs(scaleX), Math.abs(scaleY))
        : Math.abs(/[we]/.test(handle) ? scaleX : scaleY);
    scaleX = Math.sign(scaleX || 1) * ratio;
    scaleY = Math.sign(scaleY || 1) * ratio;
  }
  const degrees = (angle * 180) / Math.PI;
  canvas.rotate(degrees, cx, cy);
  canvas.translate(anchorX, anchorY);
  canvas.scale(scaleX, scaleY);
  canvas.translate(-anchorX, -anchorY);
  canvas.rotate(-degrees, cx, cy);
};

/** (before drawSelection, which keeps it when it is made) */
const drawHandles = (
  canvas: SkCanvas,
  frame: SelectionBox,
  scale: number,
  isMultiple: boolean,
  paint: ReturnType<typeof Skia.Paint>,
) => {
  "worklet";
  const [left, top, right, bottom, angle] = frame;
  paint.setPathEffect(null);
  if (isMultiple) {
    const padding = 6 / scale;
    canvas.drawRect(
      Skia.XYWHRect(
        left - padding,
        top - padding,
        right - left + 2 * padding,
        bottom - top + 2 * padding,
      ),
      paint,
    );
  }
  const fill = Skia.Paint();
  fill.setColor(Skia.Color("white"));
  // drawn smaller than they can be touched
  const size = (0.6 * HANDLE_SIZE) / scale;
  for (const { type, x, y } of getHandles(frame, scale, isMultiple)) {
    canvas.save();
    canvas.rotate((angle * 180) / Math.PI, x, y);
    if (type === "rotation") {
      canvas.drawCircle(x, y, size / 2, fill);
      canvas.drawCircle(x, y, size / 2, paint);
    } else {
      const rect = Skia.RRectXY(
        Skia.XYWHRect(x - size / 2, y - size / 2, size, size),
        size / 4,
        size / 4,
      );
      canvas.drawRRect(rect, fill);
      canvas.drawRRect(rect, paint);
    }
    canvas.restore();
  }
};

/** the website's selection colour */
export const SELECTION_COLOR = "#6965db";

/**
 * Draws dashed boxes around the selected elements and the box being drawn,
 * on a canvas in page coordinates. Lines keep their width on the screen.
 * While they are moved, the selected elements are drawn here, moved.
 */
export const drawSelection = (
  canvas: SkCanvas,
  boxes: readonly SelectionBox[],
  drag: SelectionDrag | null,
  scale: number,
  move: SelectionMove | null = null,
) => {
  "worklet";
  if (!boxes.length && !drag) {
    return;
  }
  canvas.save();
  if (move) {
    applyMove(canvas, move);
    for (const picture of move.pictures) {
      canvas.drawPicture(picture);
    }
  }
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setColor(Skia.Color(SELECTION_COLOR));
  paint.setStrokeWidth(1.5 / scale);
  const padding = 6 / scale;
  if (drag?.loop) {
    const fill = Skia.Paint();
    fill.setColor(Skia.Color(SELECTION_COLOR));
    fill.setAlphaf(0.1);
    const builder = Skia.PathBuilder.Make();
    builder.moveTo(drag.loop[0], drag.loop[1]);
    for (let i = 2; i < drag.loop.length; i += 2) {
      builder.lineTo(drag.loop[i], drag.loop[i + 1]);
    }
    const path = builder.close().detach();
    canvas.drawPath(path, fill);
    canvas.drawPath(path, paint);
  } else if (drag) {
    const fill = Skia.Paint();
    fill.setColor(Skia.Color(SELECTION_COLOR));
    fill.setAlphaf(0.1);
    const rect = Skia.XYWHRect(
      Math.min(drag.x0, drag.x1),
      Math.min(drag.y0, drag.y1),
      Math.abs(drag.x1 - drag.x0),
      Math.abs(drag.y1 - drag.y0),
    );
    canvas.drawRect(rect, fill);
    canvas.drawRect(rect, paint);
  }
  paint.setPathEffect(Skia.PathEffect.MakeDash([8 / scale, 4 / scale], 0));
  for (const [left, top, right, bottom, angle] of boxes) {
    canvas.save();
    canvas.rotate(
      (angle * 180) / Math.PI,
      (left + right) / 2,
      (top + bottom) / 2,
    );
    canvas.drawRect(
      Skia.XYWHRect(
        left - padding,
        top - padding,
        right - left + 2 * padding,
        bottom - top + 2 * padding,
      ),
      paint,
    );
    canvas.restore();
  }
  const frame = getFrame(boxes);
  if (frame && !move) {
    drawHandles(canvas, frame, scale, boxes.length > 1, paint);
  }
  canvas.restore();
};
