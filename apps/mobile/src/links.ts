// L01, L02: links on elements, as on the website (`element.link`): a web
// address, opened in the browser after asking, or a link to an element of
// the note, which shows it.
import { ELEMENT_LINK_KEY } from "@excalidraw/common";
import { PaintStyle, Skia } from "react-native-skia";

import type { SkCanvas } from "react-native-skia";

/** the app's own link to an element (L02): never a web address */
export const toElementLink = (id: string) =>
  `excalli://note?${ELEMENT_LINK_KEY}=${encodeURIComponent(id)}`;

/** The element a link is to, the app's or the website's (`?element=`). */
export const getLinkedId = (link: string) => {
  const found = new RegExp(`[?&]${ELEMENT_LINK_KEY}=([^&#]+)`).exec(link);
  if (!found) {
    return null;
  }
  try {
    return decodeURIComponent(found[1]);
  } catch {
    return null;
  }
};

/**
 * What is typed as a link, as kept: "" for none, a web address (https added
 * when there is no scheme), or a link to an element; null if it is neither,
 * so that nothing but http and https ever opens.
 */
export const toLink = (typed: string): string | null => {
  const text = typed.trim();
  if (!text || getLinkedId(text)) {
    return text;
  }
  const link = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  return /^https?:\/\/[^\s/?#]+\.[^\s/?#]+/i.test(link) && !/[\s"<>]/.test(link)
    ? link
    : null;
};

/** whether a kept link may be opened in the browser */
export const isWebLink = (link: string) =>
  !getLinkedId(link) && toLink(link) === link && /^https?:/i.test(link);

/** the badge's size and gap from the element, in dp on the screen */
export const BADGE_SIZE = 24;
const BADGE_GAP = 6;

/**
 * Where an element's link badge is (its middle, on the page): beyond its top
 * right corner, turned with it, as the website's link icon; it keeps its
 * size on the screen.
 */
export const getBadge = (
  [x1, y1, x2, y2]: readonly [number, number, number, number],
  angle: number,
  scale: number,
) => {
  "worklet";
  const offset = (BADGE_GAP + BADGE_SIZE / 2) / scale;
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const dx = x2 + offset - cx;
  const dy = y1 - offset - cy;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
};

/** an element's link, where its badge goes */
export type LinkBadge = {
  id: string;
  bounds: readonly [number, number, number, number];
  angle: number;
  isElementLink: boolean;
};

/** the website's violet */
const BADGE_COLOR = "#6965db";

/** Whether a point (on the page) is on a badge: its element's id, or null. */
export const getBadgeAt = (
  badges: readonly LinkBadge[],
  x: number,
  y: number,
  scale: number,
) => {
  "worklet";
  for (let i = badges.length - 1; i >= 0; i--) {
    const { bounds, angle, id } = badges[i];
    const at = getBadge(bounds, angle, scale);
    // (a little more than the badge, for a finger)
    if (Math.hypot(x - at.x, y - at.y) * scale < BADGE_SIZE * 0.75) {
      return id;
    }
  }
  return null;
};

/** The badges: an arrow out for a web address, a target for an element. */
export const drawBadges = (
  canvas: SkCanvas,
  badges: readonly LinkBadge[],
  scale: number,
) => {
  "worklet";
  if (!badges.length) {
    return;
  }
  const fill = Skia.Paint();
  fill.setColor(Skia.Color("#ffffff"));
  fill.setAntiAlias(true);
  const line = Skia.Paint();
  line.setColor(Skia.Color(BADGE_COLOR));
  line.setStyle(PaintStyle.Stroke);
  line.setStrokeWidth(1.5 / scale);
  line.setAntiAlias(true);
  const r = BADGE_SIZE / 2 / scale;
  for (const { bounds, angle, isElementLink } of badges) {
    const { x, y } = getBadge(bounds, angle, scale);
    canvas.drawCircle(x, y, r, fill);
    canvas.drawCircle(x, y, r, line);
    const g = r * 0.4;
    if (isElementLink) {
      canvas.drawCircle(x, y, g, line);
      canvas.drawCircle(x, y, g / 4, line);
    } else {
      canvas.drawLine(x - g, y + g, x + g, y - g, line);
      canvas.drawLine(x + g, y - g, x, y - g, line);
      canvas.drawLine(x + g, y - g, x + g, y, line);
    }
  }
};
