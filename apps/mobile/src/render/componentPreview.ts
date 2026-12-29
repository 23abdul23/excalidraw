// SD05, SD06: how a System Design component looks, drawn by the page's own
// renderer, for the component bar and under the pen while it is dragged.
import { arrayToMap } from "@excalidraw/common";
import { restoreElement } from "excalidraw-restore";
import { Skia } from "react-native-skia";

import type {
  NonDeletedExcalidrawElement,
  Theme,
} from "@excalidraw/element/types";
import type { SkPicture } from "react-native-skia";

import { placeComponent } from "../systemDesign";

import { canDraw, toPageItem } from "./drawElement";
import { decodeImage } from "./images";

import type { SystemDesignComponent } from "../systemDesign";

export type ComponentPicture = {
  /** centred on 0, 0, at 100% */
  picture: SkPicture;
  width: number;
  height: number;
};

const cache = new Map<string, ComponentPicture>();

/** The component as it is placed, at 100%, centred on 0, 0. */
export const getComponentPicture = (
  component: SystemDesignComponent,
  theme: Theme,
): ComponentPicture => {
  const key = `${component.id}:${theme}`;
  const cached = cache.get(key);
  if (cached) {
    return cached;
  }
  const { elements, files } = placeComponent(component, { x: 0, y: 0 });
  const images = new Map(
    files.map(({ id, file }) => [id, decodeImage(file)] as const),
  );
  const map = arrayToMap(elements);
  const shown = elements.flatMap((element) => {
    const restored = restoreElement(element, map, null);
    return restored && canDraw(restored as NonDeletedExcalidrawElement)
      ? [restored as NonDeletedExcalidrawElement]
      : [];
  });
  const items = shown.map((element) =>
    toPageItem(element, arrayToMap(shown), images, theme),
  );
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(
    Skia.XYWHRect(-1000, -1000, 2000, 2000),
  );
  for (const { picture } of items) {
    canvas.drawPicture(picture);
  }
  const result = {
    picture: recorder.finishRecordingAsPicture(),
    // (the website's size of it, with its decoration)
    width: component.width,
    height: component.height,
  };
  cache.set(key, result);
  return result;
};
