import {
  STICKY_NOTE_EDGE_SHADOW_OPACITY,
  STICKY_NOTE_EDGE_SHADOW_WIDTH,
  STICKY_NOTE_FOOTER,
  STICKY_NOTE_SHADOW_OPACITY,
} from "@excalidraw/common";
import {
  getStickyNoteFooter,
  getStickyNotePathCommands,
} from "@excalidraw/element";
import { ClipOp, PaintStyle, Skia } from "react-native-skia";

import { toShown } from "../theme";

import { drawLineEndingAt } from "./text";

import type { StickyNotePathCommand } from "@excalidraw/element";
import type { ExcalidrawStickyNoteElement } from "@excalidraw/element/types";
import type { SkCanvas } from "react-native-skia";
import type { Theme } from "../theme";

const toPath = (commands: StickyNotePathCommand[]) => {
  const path = Skia.PathBuilder.Make();
  for (const command of commands) {
    if (command.type === "move") {
      path.moveTo(command.point.x, command.point.y);
    } else if (command.type === "line") {
      path.lineTo(command.point.x, command.point.y);
    } else {
      path.quadTo(
        command.control.x,
        command.control.y,
        command.point.x,
        command.point.y,
      );
    }
  }
  return path.close().detach();
};

/**
 * A sticky note as the website draws it (its renderElement): a shadow, the
 * paper with a faint edge, and the date at the bottom right. Its text is a
 * label, an element of its own.
 */
export const drawStickyNote = (
  canvas: SkCanvas,
  element: ExcalidrawStickyNoteElement,
  theme: Theme,
) => {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(`rgba(0, 0, 0, ${STICKY_NOTE_SHADOW_OPACITY})`));
  canvas.drawPath(
    toPath(getStickyNotePathCommands(element, { shadow: true })),
    paint,
  );
  const paper = toPath(getStickyNotePathCommands(element));
  paint.setColor(Skia.Color(toShown(element.backgroundColor, theme)));
  canvas.drawPath(paper, paint);
  canvas.save();
  canvas.clipPath(paper, ClipOp.Intersect, true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(STICKY_NOTE_EDGE_SHADOW_WIDTH * 2);
  paint.setColor(
    Skia.Color(`rgba(0, 0, 0, ${STICKY_NOTE_EDGE_SHADOW_OPACITY})`),
  );
  canvas.drawPath(paper, paint);
  canvas.restore();
  const footer = getStickyNoteFooter(element);
  if (footer) {
    drawLineEndingAt(
      canvas,
      footer.text,
      `${STICKY_NOTE_FOOTER.fontSize}px ${STICKY_NOTE_FOOTER.fontFamily}`,
      toShown(element.strokeColor, theme),
      footer.x,
      footer.y,
    );
  }
};
