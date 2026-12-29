import { PixelRatio } from "react-native";
import { ClipOp, FilterMode, MipmapMode, Skia } from "react-native-skia";

import { getBandsBetween, getBandsToCache, HOME } from "./bands";
import { drawGrid } from "./grid";

import type { PagePosition } from "../modules/pen";
import type { Bounds } from "./bands";
import type { GRID_COLORS } from "./grid";
import type {
  SkCanvas,
  SkImage,
  SkPicture,
  SkSurface,
} from "react-native-skia";

/** the width that a band holds at full sharpness; wider content is blurred */
export const PAGE_WIDTH = HOME.right - HOME.left;

/** colours of the page and of what is around it */
export type PageColors = { paper: string; margin: string };

export const LIGHT_PAGE: PageColors = { paper: "#ffffff", margin: "#e9ecef" };

const DENSITY = PixelRatio.get();
/** whole pixels, so that bands meet without a seam */
const BAND_PIXELS = Math.round(256 * DENSITY);
export const BAND_HEIGHT = BAND_PIXELS / DENSITY;

/**
 * Bands in memory. Together with the two detail surfaces, this is all that is
 * ever allocated for the page: about 100 MB (at 2 pixels per dp) and 66 MB (on
 * a 2800x1980 screen).
 */
export const MAX_BANDS = 24;

/** how much of the detail is above and below the screen, in screen heights */
const DETAIL_MARGIN = 0.25;

/**
 * The view in dp; where one can scroll (`page`), and what the bands cover
 * (`content`), in page coordinates
 */
export type PageView = {
  width: number;
  height: number;
  page: Bounds;
  content: Bounds;
};

/** an element, ready to be drawn */
export type PageItem = {
  picture: SkPicture;
  bounds: Bounds;
  /** items with a higher one are drawn over it (compared as text) */
  index: string;
};

/** an image, and where it goes on the page */
export type Layer = { image: SkImage; bounds: Bounds };

type CachedLayer = Layer & { surface: SkSurface };

const drawStrokes = (
  { surface, bounds }: CachedLayer,
  strokes: Iterable<PageItem>,
  /** the paper's colour if the layer is drawn from scratch */
  paper: string | null,
  /** drawn on the paper (V01) */
  grid: typeof GRID_COLORS | null = null,
) => {
  const canvas = surface.getCanvas();
  canvas.save();
  // (bands of content wider than PAGE_WIDTH have fewer pixels across)
  canvas.scale(
    surface.width() / (bounds.right - bounds.left),
    surface.height() / (bounds.bottom - bounds.top),
  );
  canvas.translate(-bounds.left, -bounds.top);
  if (paper) {
    canvas.drawColor(Skia.Color(paper));
    if (grid) {
      drawGrid(
        canvas,
        bounds,
        surface.width() / (bounds.right - bounds.left) / DENSITY,
        grid,
      );
    }
  }
  for (const { picture } of strokes) {
    canvas.drawPicture(picture);
  }
  canvas.restore();
  surface.flush();
};

const compareIndex = (a: PageItem, b: PageItem) =>
  a.index < b.index ? -1 : a.index > b.index ? 1 : 0;

const isOverlapping = (a: Bounds, b: Bounds) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * Images of the page, so that a frame only has to place a few of them. The
 * bands are sharp at 100% zoom. At any other zoom, the detail is drawn over
 * them once the page stands still: the visible part, at that zoom.
 *
 * shortcut: beyond the detail, a zoomed-in page is blurred while it moves;
 * cache tiles per zoom level if that is disturbing.
 */
export class PageCache {
  private strokesByBand = new Map<number, Set<PageItem>>();
  /** the highest index of any stroke so far */
  private topIndex = "";

  private bands = new Map<number, CachedLayer>();
  private freeSurfaces: SkSurface[] = [];
  private surfaceCount = 0;

  private detail: CachedLayer | null = null;
  /** drawn while the other one is on the screen */
  private spareDetailSurface: SkSurface | null = null;

  private view: PageView = {
    width: 0,
    height: 0,
    page: HOME,
    content: HOME,
  };
  private position: PagePosition | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    /** called with what to draw, after every change */
    private onChange: (layers: Layer[]) => void,
    private paper = LIGHT_PAGE.paper,
  ) {}

  private grid: typeof GRID_COLORS | null = null;

  /** Draws everything again on this paper, with this grid or none. */
  setBackground(paper: string, grid: typeof GRID_COLORS | null) {
    if (paper !== this.paper || grid !== this.grid) {
      this.paper = paper;
      this.grid = grid;
      this.redraw([...this.bands.keys()]);
    }
  }

  setView(view: PageView) {
    const { content } = this.view;
    this.view = view;
    if (
      view.content.left !== content.left ||
      view.content.right !== content.right
    ) {
      // every band now holds another part of the page
      const { left, right } = view.content;
      for (const [band, layer] of this.bands) {
        const moved = { ...layer, bounds: { ...layer.bounds, left, right } };
        drawStrokes(moved, this.getStrokesOf(band), this.paper, this.grid);
        this.bands.set(band, moved);
      }
      this.publish();
    }
    this.update();
  }

  setPosition(position: PagePosition) {
    this.position = position;
    this.update();
  }

  add(newStrokes: readonly PageItem[]) {
    const strokes = [...newStrokes].sort(compareIndex);
    if (!strokes.length) {
      return;
    }
    // or it goes below others, as when erasing is undone
    const isOnTop = strokes[0].index >= this.topIndex;
    const highest = strokes[strokes.length - 1].index;
    if (highest > this.topIndex) {
      this.topIndex = highest;
    }
    const changed = new Map<number, PageItem[]>();
    for (const stroke of strokes) {
      const { top, bottom } = stroke.bounds;
      for (const band of getBandsBetween(top, bottom, BAND_HEIGHT)) {
        const inBand = this.strokesByBand.get(band) ?? new Set();
        this.strokesByBand.set(band, inBand.add(stroke));
        changed.set(band, [...(changed.get(band) ?? []), stroke]);
      }
    }
    if (!isOnTop) {
      this.redraw(changed.keys());
      return;
    }
    for (const [band, added] of changed) {
      const layer = this.bands.get(band);
      if (layer) {
        drawStrokes(layer, added, null);
      }
    }
    const { detail } = this;
    if (detail) {
      drawStrokes(
        detail,
        strokes.filter(({ bounds }) => isOverlapping(bounds, detail.bounds)),
        null,
      );
    }
    this.publish();
  }

  remove(strokes: readonly PageItem[]) {
    const changed = new Set<number>();
    for (const stroke of strokes) {
      const { top, bottom } = stroke.bounds;
      for (const band of getBandsBetween(top, bottom, BAND_HEIGHT)) {
        this.strokesByBand.get(band)?.delete(stroke);
        changed.add(band);
      }
    }
    this.redraw(changed);
  }

  private redraw(bands: Iterable<number>) {
    for (const band of bands) {
      const layer = this.bands.get(band);
      if (layer) {
        drawStrokes(layer, this.getStrokesOf(band), this.paper, this.grid);
      }
    }
    if (this.detail) {
      drawStrokes(
        this.detail,
        this.getStrokesIn(this.detail.bounds),
        this.paper,
        this.grid,
      );
    }
    this.publish();
  }

  private getStrokesOf(band: number) {
    return [...(this.strokesByBand.get(band) ?? [])].sort(compareIndex);
  }

  private getStrokesIn(bounds: Bounds) {
    const strokes = new Set<PageItem>();
    for (const band of getBandsBetween(
      bounds.top,
      bounds.bottom,
      BAND_HEIGHT,
    )) {
      for (const stroke of this.strokesByBand.get(band) ?? []) {
        if (isOverlapping(stroke.bounds, bounds)) {
          strokes.add(stroke);
        }
      }
    }
    return [...strokes].sort(compareIndex);
  }

  private publish() {
    const layers = [...this.bands.values()];
    if (this.detail) {
      layers.push(this.detail);
    }
    this.onChange(layers.map(({ image, bounds }) => ({ image, bounds })));
  }

  /** draws what is missing at the current position, a bit at a time */
  private update() {
    clearTimeout(this.timer);
    const { position, view } = this;
    if (!position || !view.height) {
      return;
    }
    if (!position.isMoving) {
      this.updateDetail(position);
    }
    const top = -position.y / position.scale;
    const wanted = getBandsToCache(
      top,
      top + view.height / position.scale,
      BAND_HEIGHT,
      Math.floor(view.page.top / BAND_HEIGHT),
      Math.floor(view.page.bottom / BAND_HEIGHT),
      MAX_BANDS,
    );
    const drawNext = () => {
      const band = wanted.find((candidate) => !this.bands.has(candidate));
      if (band === undefined) {
        return;
      }
      this.drawBand(band, wanted);
      this.timer = setTimeout(drawNext, 0);
    };
    this.timer = setTimeout(drawNext, 0);
  }

  private drawBand(band: number, wanted: readonly number[]) {
    let surface = this.freeSurfaces.pop();
    if (!surface && this.surfaceCount < MAX_BANDS) {
      surface = Skia.Surface.MakeOffscreen(
        Math.round(PAGE_WIDTH * DENSITY),
        BAND_PIXELS,
      );
      this.surfaceCount++;
    }
    if (!surface) {
      // reuse the one of a band that is far away
      const unused = [...this.bands.keys()].find(
        (key) => !wanted.includes(key),
      )!;
      surface = this.bands.get(unused)!.surface;
      this.bands.delete(unused);
      this.publish();
    }
    const layer = {
      surface,
      image: surface.asImage(),
      bounds: {
        left: this.view.content.left,
        top: band * BAND_HEIGHT,
        right: this.view.content.right,
        bottom: (band + 1) * BAND_HEIGHT,
      },
    };
    drawStrokes(layer, this.getStrokesOf(band), this.paper, this.grid);
    this.bands.set(band, layer);
    this.publish();
  }

  private updateDetail({ x, y, scale }: PagePosition) {
    const { content } = this.view;
    if (scale === 1 && content.right - content.left === PAGE_WIDTH) {
      if (this.detail) {
        this.spareDetailSurface = this.detail.surface;
        this.detail = null;
        this.publish();
      }
      return;
    }
    const width = Math.round(this.view.width * DENSITY);
    const margin = Math.round(this.view.height * DENSITY * DETAIL_MARGIN);
    const height = Math.round(this.view.height * DENSITY) + 2 * margin;
    let surface = this.spareDetailSurface;
    if (surface?.width() !== width || surface.height() !== height) {
      surface?.dispose();
      surface = Skia.Surface.MakeOffscreen(width, height);
    }
    const left = -x / scale;
    const top = (-margin / DENSITY - y) / scale;
    const layer = {
      surface,
      image: surface.asImage(),
      bounds: {
        left,
        top,
        right: left + width / DENSITY / scale,
        bottom: top + height / DENSITY / scale,
      },
    };
    drawStrokes(layer, this.getStrokesIn(layer.bounds), this.paper, this.grid);
    this.spareDetailSurface = this.detail?.surface ?? null;
    this.detail = layer;
    this.publish();
  }
}

/** Draws the page in the current position. */
export const drawPage = (
  canvas: SkCanvas,
  layers: readonly Layer[],
  { x, y, scale }: PagePosition,
  view: { height: number; page: Bounds; colors: PageColors },
) => {
  "worklet";
  canvas.drawColor(Skia.Color(view.colors.margin));
  canvas.translate(x, y);
  canvas.scale(scale, scale);
  const { left, top: pageTop, right, bottom: pageBottom } = view.page;
  const page = Skia.XYWHRect(left, pageTop, right - left, pageBottom - pageTop);
  canvas.clipRect(page, ClipOp.Intersect, true);
  canvas.drawColor(Skia.Color(view.colors.paper));
  const top = -y / scale;
  const bottom = top + view.height / scale;
  for (const { image, bounds } of layers) {
    if (bounds.top < bottom && bounds.bottom > top) {
      canvas.drawImageRectOptions(
        image,
        Skia.XYWHRect(0, 0, image.width(), image.height()),
        Skia.XYWHRect(
          bounds.left,
          bounds.top,
          bounds.right - bounds.left,
          bounds.bottom - bounds.top,
        ),
        FilterMode.Linear,
        MipmapMode.None,
      );
    }
  }
};
