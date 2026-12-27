import {
  COLOR_PALETTE,
  ROUNDNESS,
  getSizeFromPoints,
  randomId,
} from "@excalidraw/common";
import {
  convertToExcalidrawElements,
  newImageElement,
  newLinearElement,
  syncInvalidIndices,
} from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import type { LocalPoint } from "@excalidraw/math";
import type {
  ExcalidrawElement,
  ExcalidrawTextElement,
} from "@excalidraw/element/types";
import type { RenderEnvironment } from "@excalidraw/element";
import type { TranslationKeys } from "@excalidraw/excalidraw/i18n";
import type { BinaryFileData, BinaryFiles } from "@excalidraw/excalidraw/types";

import { MYSQL_LOGO, REDIS_LOGO } from "./logos";

export type SystemDesignCategory =
  | "client"
  | "network"
  | "compute"
  | "data"
  | "messaging";

/** [stroke, fill] */
type Colors = readonly [stroke: string, fill: string];

/** A decoration line. Points are relative to the body's top left corner. */
type Line = {
  points: readonly LocalPoint[];
  curved?: boolean;
  /** `accent` fills a closed line with the stroke color */
  fill?: "body" | "accent";
  /** drawn below the body instead of on top of it */
  behind?: boolean;
};

type Shape = {
  type: "rectangle" | "ellipse";
  width: number;
  height: number;
  /** corner radius of a rectangle */
  radius?: number;
  colors: Colors;
  labelAlign?: Pick<ExcalidrawTextElement, "textAlign" | "verticalAlign">;
  /** drawn on the body, see `createLogo` */
  logo?: BinaryFileData;
  /** given the body's size, as a long label makes it grow */
  decorate: (width: number, height: number) => Line[];
};

const COLORS: Record<
  | "gray"
  | "violet"
  | "cyan"
  | "blue"
  | "green"
  | "red"
  | "orange"
  | "teal"
  | "grape",
  Colors
> = {
  gray: [COLOR_PALETTE.gray[4], COLOR_PALETTE.gray[1]],
  violet: [COLOR_PALETTE.violet[4], COLOR_PALETTE.violet[1]],
  cyan: [COLOR_PALETTE.cyan[4], COLOR_PALETTE.cyan[1]],
  blue: [COLOR_PALETTE.blue[4], COLOR_PALETTE.blue[1]],
  green: [COLOR_PALETTE.green[4], COLOR_PALETTE.green[1]],
  red: [COLOR_PALETTE.red[4], COLOR_PALETTE.red[1]],
  orange: [COLOR_PALETTE.orange[4], COLOR_PALETTE.orange[1]],
  teal: [COLOR_PALETTE.teal[4], COLOR_PALETTE.teal[1]],
  grape: [COLOR_PALETTE.grape[4], COLOR_PALETTE.grape[1]],
};

const LABEL_FONT_SIZE = 20;
const LABEL_BELOW_ICON: Shape["labelAlign"] = {
  textAlign: "center",
  verticalAlign: "bottom",
};

const path = (...points: [x: number, y: number][]) =>
  points.map(([x, y]) => pointFrom<LocalPoint>(x, y));

/** points along an ellipse; angles in degrees, clockwise from 3 o'clock */
const arc = (
  [cx, cy]: [x: number, y: number],
  [rx, ry]: [rx: number, ry: number],
  from = 0,
  to = 360,
) => {
  const steps = Math.max(4, Math.round(Math.abs(to - from) / 20));
  return path(
    ...Array.from({ length: steps + 1 }, (_, step): [number, number] => {
      const angle = ((from + ((to - from) * step) / steps) * Math.PI) / 180;
      return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
    }),
  );
};

const dot = (x: number, y: number, radius: number): Line => ({
  points: arc([x, y], [radius, radius]),
  curved: true,
  fill: "accent",
});

const box = (x: number, y: number, width: number, height: number) =>
  path(
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
    [x, y],
  );

/**
 * The body is the front of the cylinder: its rounded corners make the bottom,
 * and the lid is a line, as arrows would bind to an ellipse. The lid is placed
 * to cover the body's top edge and to meet its sides below the top corners.
 */
const cylinder = (colors: Colors): Shape => ({
  type: "rectangle",
  width: 140,
  height: 100,
  radius: 20,
  colors,
  decorate: (width) => [
    {
      points: arc([width / 2, 11], [width / 2, 16], 90, 450),
      curved: true,
      fill: "body",
    },
  ],
});

/** On white (near black in the dark theme), with the logo above the label */
const withLogo = (shape: Shape, file: BinaryFileData): Shape => ({
  ...shape,
  width: 150,
  height: 130,
  colors: [shape.colors[0], COLOR_PALETTE.white],
  labelAlign: LABEL_BELOW_ICON,
  logo: file,
});

/** keeps the ids as the keys' type */
const defineShapes = <Id extends string>(shapes: Record<Id, Shape>) => shapes;

const SHAPES = defineShapes({
  // a browser window
  client: {
    type: "rectangle",
    width: 150,
    height: 100,
    radius: 10,
    colors: COLORS.gray,
    decorate: (width) => [
      { points: path([0, 24], [width, 24]) },
      ...[14, 28, 42].map((x) => dot(x, 12, 3.5)),
    ],
  },
  // a phone
  mobile: {
    type: "rectangle",
    width: 90,
    height: 150,
    radius: 16,
    colors: COLORS.gray,
    decorate: (width, height) => [
      { points: path([width / 2 - 12, 12], [width / 2 + 12, 12]) },
      { points: path([0, 24], [width, 24]) },
      { points: path([0, height - 24], [width, height - 24]) },
      dot(width / 2, height - 12, 4),
    ],
  },
  // a globe, open in the middle for the label
  dns: {
    type: "ellipse",
    width: 130,
    height: 130,
    colors: COLORS.violet,
    decorate: (width, height) => {
      const center: [number, number] = [width / 2, height / 2];
      // half the width of the globe at the parallels
      const half = (Math.sqrt(1 - 0.4 ** 2) * width) / 2;
      const top = height * 0.3;
      const bottom = height * 0.7;
      return [
        { points: path([center[0] - half, top], [center[0] + half, top]) },
        {
          points: path([center[0] - half, bottom], [center[0] + half, bottom]),
        },
        // the meridians, above and below the label
        ...[-1, 1].flatMap((side): Line[] => [
          {
            points: arc(
              center,
              [(side * width) / 4, height / 2],
              -90,
              -(Math.asin(0.4) * 180) / Math.PI,
            ),
            curved: true,
          },
          {
            points: arc(
              center,
              [(side * width) / 4, height / 2],
              90,
              (Math.asin(0.4) * 180) / Math.PI,
            ),
            curved: true,
          },
        ]),
      ];
    },
  },
  // an origin with edge locations around it
  cdn: {
    type: "ellipse",
    width: 100,
    height: 70,
    colors: COLORS.violet,
    decorate: (width, height) =>
      [-140, -90, -40, 40, 90, 140].flatMap((degrees): Line[] => {
        const angle = (degrees * Math.PI) / 180;
        const at = (scaleX: number, scaleY: number): [number, number] => [
          width / 2 + Math.cos(angle) * (width / 2 + scaleX),
          height / 2 + Math.sin(angle) * (height / 2 + scaleY),
        ];
        return [
          { points: path(at(0, 0), at(20, 20)), behind: true },
          {
            points: arc(at(24, 20), [7, 7]),
            curved: true,
            fill: "accent",
          },
        ];
      }),
  },
  // one way in, three ways out
  "load-balancer": {
    type: "rectangle",
    width: 160,
    height: 100,
    radius: 14,
    colors: COLORS.violet,
    labelAlign: LABEL_BELOW_ICON,
    decorate: (width) => {
      const x = width / 2;
      const y = 34;
      return [
        { points: path([x - 44, y], [x - 8, y]) },
        dot(x - 4, y, 6),
        ...[-20, 0, 20].flatMap((dy): Line[] => [
          { points: path([x, y], [x + 40, y + dy]) },
          dot(x + 42, y + dy, 5),
        ]),
      ];
    },
  },
  // a gate between two towers
  "api-gateway": {
    type: "rectangle",
    width: 180,
    height: 90,
    colors: COLORS.violet,
    decorate: (width, height) => [
      ...[20, width - 20].map((x) => ({ points: path([x, 0], [x, height]) })),
      ...[0, 12, width - 20, width - 8].map(
        (x): Line => ({ points: box(x, -12, 8, 12), fill: "body" }),
      ),
    ],
  },
  // rack units
  server: {
    type: "rectangle",
    width: 140,
    height: 110,
    radius: 8,
    colors: COLORS.cyan,
    decorate: (width, height) =>
      [
        { line: 30, middle: 15 },
        { line: height - 30, middle: height - 15 },
      ].flatMap(({ line, middle }): Line[] => [
        { points: path([0, line], [width, line]) },
        dot(16, middle, 4),
        dot(30, middle, 4),
        { points: path([width - 60, middle], [width - 14, middle]) },
      ]),
  },
  // a module with its two connectors
  service: {
    type: "rectangle",
    width: 140,
    height: 90,
    colors: COLORS.cyan,
    decorate: (_width, height) =>
      [0.2, 0.6].map((share) => ({
        points: box(-12, height * share, 24, height * 0.2),
        fill: "body",
      })),
  },
  // a gear
  worker: {
    type: "ellipse",
    width: 110,
    height: 110,
    colors: COLORS.cyan,
    decorate: (width, height) => {
      const teeth = 10;
      const points = Array.from({ length: teeth }, (_, tooth) =>
        [
          [-0.3, 1],
          [-0.18, 1.22],
          [0.18, 1.22],
          [0.3, 1],
        ].map(([offset, scale]): [number, number] => {
          const angle = ((tooth + offset) / teeth) * 2 * Math.PI;
          return [
            (width / 2) * (1 + scale * Math.cos(angle)),
            (height / 2) * (1 + scale * Math.sin(angle)),
          ];
        }),
      ).flat();
      return [
        { points: path(...points, points[0]), fill: "body", behind: true },
      ];
    },
  },
  database: cylinder(COLORS.gray),
  mysql: withLogo(cylinder(COLORS.blue), MYSQL_LOGO),
  redis: withLogo(cylinder(COLORS.red), REDIS_LOGO),
  // a lightning bolt, for fast
  cache: {
    type: "rectangle",
    width: 130,
    height: 100,
    radius: 14,
    colors: COLORS.orange,
    labelAlign: LABEL_BELOW_ICON,
    decorate: (width) => {
      const x = width / 2;
      return [
        {
          points: path(
            [x + 6, 8],
            [x - 16, 38],
            [x - 2, 38],
            [x - 8, 62],
            [x + 16, 30],
            [x + 2, 30],
            [x + 6, 8],
          ),
          fill: "accent",
        },
      ];
    },
  },
  // a bucket
  "object-storage": {
    type: "rectangle",
    width: 130,
    height: 90,
    radius: 22,
    colors: COLORS.teal,
    decorate: (width) => [
      {
        points: arc([width / 2, 0], [width / 2 - 8, 34], 180, 360),
        curved: true,
        behind: true,
      },
      { points: box(-8, -4, width + 16, 18), fill: "body" },
    ],
  },
  // messages in line
  "message-queue": {
    type: "rectangle",
    width: 170,
    height: 90,
    radius: 14,
    colors: COLORS.grape,
    labelAlign: { textAlign: "center", verticalAlign: "top" },
    decorate: (width, height) => {
      const x = width / 2;
      const y = height - 44;
      return [
        ...[-62, -32, -2].map(
          (dx): Line => ({ points: box(x + dx, y, 22, 28), fill: "accent" }),
        ),
        { points: path([x + 32, y + 14], [x + 62, y + 14]) },
        { points: path([x + 50, y + 4], [x + 62, y + 14], [x + 50, y + 24]) },
      ];
    },
  },
});

export type SystemDesignComponentId = keyof typeof SHAPES;

export type SystemDesignComponent = {
  id: SystemDesignComponentId;
  labelKey: TranslationKeys;
  category: SystemDesignCategory;
  /** size on the canvas with a short label, decoration included */
  width: number;
  height: number;
};

const component = (
  id: SystemDesignComponentId,
  category: SystemDesignCategory,
  width: number = SHAPES[id].width,
  height: number = SHAPES[id].height,
): SystemDesignComponent => ({
  id,
  labelKey: `systemDesign.components.${id}`,
  category,
  width,
  height,
});

/** in the order they're offered in */
export const SYSTEM_DESIGN_COMPONENTS: readonly SystemDesignComponent[] = [
  component("client", "client"),
  component("mobile", "client"),
  component("dns", "network"),
  component("cdn", "network", 128, 124),
  component("load-balancer", "network"),
  component("api-gateway", "network", 180, 102),
  component("server", "compute"),
  component("service", "compute", 152, 90),
  component("worker", "compute", 134, 134),
  component("database", "data", 140, 105),
  component("mysql", "data", 150, 135),
  component("redis", "data", 150, 135),
  component("cache", "data"),
  component("object-storage", "data", 146, 124),
  component("message-queue", "messaging"),
];

const createLine = (
  { points, curved, fill }: Line,
  body: ExcalidrawElement,
) => {
  const [[x, y]] = points;
  const localPoints = points.map(([px, py]) =>
    pointFrom<LocalPoint>(px - x, py - y),
  );
  return newLinearElement({
    type: "line",
    x: body.x + x,
    y: body.y + y,
    ...getSizeFromPoints(localPoints),
    points: localPoints,
    polygon: !!fill,
    roundness: curved ? { type: ROUNDNESS.PROPORTIONAL_RADIUS } : null,
    strokeColor: body.strokeColor,
    backgroundColor:
      fill === "accent"
        ? body.strokeColor
        : fill === "body"
        ? body.backgroundColor
        : COLOR_PALETTE.transparent,
    fillStyle: body.fillStyle,
    strokeWidth: body.strokeWidth,
    roughness: body.roughness,
    groupIds: body.groupIds,
  });
};

/**
 * The logo, and the outline and fill of the body, which itself is invisible.
 *
 * The body has to be in front for arrows to bind to it (an image hides what is
 * behind it, and its outline is the same as the body's) and for a double-click
 * on the logo to edit the label, not to crop the image. Being invisible, it
 * doesn't cover the logo when it's given another background.
 */
const createLogo = (
  file: BinaryFileData,
  { width, height, radius = 0 }: Shape,
  body: ExcalidrawElement,
) => {
  const corner = (x: number, y: number, from: number) =>
    arc([x, y], [radius, radius], from, from + 90);
  const outline = [
    ...corner(radius, radius, 180),
    ...corner(body.width - radius, radius, 270),
    ...corner(body.width - radius, body.height - radius, 0),
    ...corner(radius, body.height - radius, 90),
  ];

  return [
    createLine({ points: [...outline, outline[0]], fill: "body" }, body),
    newImageElement({
      type: "image",
      x: body.x,
      y: body.y,
      width,
      height,
      roundness: body.roundness,
      groupIds: body.groupIds,
      fileId: file.id,
    }),
  ];
};

/** The files a component's elements refer to. Same object for every call. */
export const getComponentFiles = (
  id: SystemDesignComponentId,
): BinaryFiles | null => COMPONENT_FILES.get(id) ?? null;

const COMPONENT_FILES = new Map<SystemDesignComponentId, BinaryFiles>(
  SYSTEM_DESIGN_COMPONENTS.flatMap(({ id }) => {
    const file = SHAPES[id].logo;
    return file ? [[id, { [file.id]: file }]] : [];
  }),
);

/**
 * Creates a component's elements, with fresh ids and its body at the origin.
 *
 * A component is a group of native elements that any Excalidraw can open. Its
 * body holds the label and is the element that arrows bind to, which is why the
 * rest is made of lines (but for a logo, see `createLogo`).
 */
export const createComponentElements = (
  id: SystemDesignComponentId,
  label: string,
  /** measures the label (the host's, in the editor) */
  renderEnvironment?: RenderEnvironment,
): readonly ExcalidrawElement[] => {
  const shape = SHAPES[id];
  const [stroke, fill] = shape.colors;
  const groupIds = [randomId()];

  const [body, ...labels] = convertToExcalidrawElements(
    [
      {
        type: shape.type,
        x: 0,
        y: 0,
        width: shape.width,
        height: shape.height,
        roundness: shape.radius
          ? { type: ROUNDNESS.ADAPTIVE_RADIUS, value: shape.radius }
          : null,
        strokeColor: stroke,
        backgroundColor: fill,
        fillStyle: "solid",
        opacity: shape.logo ? 0 : 100,
        groupIds,
        // identifies the component once its label has been edited
        customData: { systemDesign: { id, v: 1 } },
        label: {
          text: label,
          fontSize: LABEL_FONT_SIZE,
          strokeColor: COLOR_PALETTE.black,
          groupIds,
          ...shape.labelAlign,
        },
      },
    ],
    { renderEnvironment },
  );

  // a label that doesn't fit has made the body grow
  const lines = shape.decorate(body.width, body.height);
  const createLines = (behind: boolean) =>
    lines
      .filter((line) => !!line.behind === behind)
      .map((line) => createLine(line, body));

  return syncInvalidIndices([
    ...(shape.logo ? createLogo(shape.logo, shape, body) : []),
    ...createLines(true),
    body,
    ...labels,
    ...createLines(false),
  ]);
};
