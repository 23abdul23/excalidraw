import { PaintStyle, Skia } from "react-native-skia";

import { getShapeBox } from "../shapes";

import type { SkCanvas } from "react-native-skia";
import type { ShapeKind } from "../shapes";

/** a shape being drawn, until JavaScript has drawn the element */
export type ShapeDraft = {
  kind: ShapeKind;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  keepRatio: boolean;
  fromCenter: boolean;
  /** as shown, in the theme */
  color: string;
  /** the pen lifted: the element replaces it once drawn */
  isDone: boolean;
};

/** A plain outline of the shape, where the engine's rough one will be. */
export const drawDraft = (canvas: SkCanvas, draft: ShapeDraft | null) => {
  "worklet";
  if (!draft) {
    return;
  }
  const { kind, x0, y0, x1, y1, keepRatio, fromCenter } = draft;
  const [x, y, width, height] = getShapeBox(
    x0,
    y0,
    x1,
    y1,
    keepRatio,
    fromCenter,
  );
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(2);
  paint.setColor(Skia.Color(draft.color));
  if (kind === "rectangle") {
    canvas.drawRect(Skia.XYWHRect(x, y, width, height), paint);
  } else if (kind === "ellipse") {
    canvas.drawOval(Skia.XYWHRect(x, y, width, height), paint);
  } else {
    const path = Skia.PathBuilder.Make()
      .moveTo(x + width / 2, y)
      .lineTo(x + width, y + height / 2)
      .lineTo(x + width / 2, y + height)
      .lineTo(x, y + height / 2)
      .close()
      .detach();
    canvas.drawPath(path, paint);
  }
};
