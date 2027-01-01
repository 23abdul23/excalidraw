import Svg, { Path } from "react-native-svg";

import { useUI } from "./theme";

/** 24x24 line icons, a path per stroke (after the website's look) */
const PATHS = {
  hand: [
    "M18 11V6a2 2 0 0 0-4 0v5",
    "M14 10V4a2 2 0 0 0-4 0v6",
    "M10 10.5V6a2 2 0 0 0-4 0v8",
    "M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15",
  ],
  select: [
    "M4 4.7a.5.5 0 0 1 .7-.7l16 6.5a.5.5 0 0 1-.1.9l-6.1 1.6a2 2 0 0 0-1.4 1.4l-1.6 6.1a.5.5 0 0 1-.9.1z",
  ],
  rectangle: ["M3 5h18v14H3z"],
  diamond: ["M12 3 21 12 12 21 3 12z"],
  ellipse: ["M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z"],
  arrow: ["M5 12h14", "m13 6 6 6-6 6"],
  doubleArrow: ["M4 12h16", "m8 8-4 4 4 4", "m16 8 4 4-4 4"],
  line: ["M5 19 19 5"],
  pen: ["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"],
  text: ["M5 6V4h14v2", "M12 4v16", "M9 20h6"],
  image: ["M3 5h18v14H3z", "m3 16 5-5 4 4 3-3 6 6", "M8.5 8.5h.01"],
  eraser: [
    "m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21",
    "M22 21H7",
    "m5 11 9 9",
  ],
  stickynote: ["M4 4h16v11l-5 5H4z", "M15 20v-5h5"],
  frame: ["M6 2v20", "M18 2v20", "M2 6h20", "M2 18h20"],
  autoshape: ["m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"],
  fill: [
    "m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0z",
    "m5 2 5 5",
    "M2 13h15",
    "M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4z",
  ],
  laser: [
    "M12 2v4",
    "M12 18v4",
    "M2 12h4",
    "M18 12h4",
    "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  ],
  camera: [
    "M4 7h3l2-3h6l2 3h3v13H4z",
    "M12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
  ],
  embed: [
    "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
    "M3 12h18",
    "M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z",
  ],
  more: ["M5 12h.01", "M12 12h.01", "M19 12h.01"],
  menu: ["M4 6h16", "M4 12h16", "M4 18h16"],
  undo: ["M9 14 4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 0 11H11"],
  redo: ["m15 14 5-5-5-5", "M20 9H9.5a5.5 5.5 0 0 0 0 11H13"],
  check: ["M20 6 9 17l-5-5"],
  trash: ["M3 6h18", "M8 6V4h8v2", "M19 6l-1 14H6L5 6", "M10 11v6", "M14 11v6"],
  fit: [
    "M8 3H5a2 2 0 0 0-2 2v3",
    "M21 8V5a2 2 0 0 0-2-2h-3",
    "M3 16v3a2 2 0 0 0 2 2h3",
    "M16 21h3a2 2 0 0 0 2-2v-3",
  ],
  close: ["M6 6l12 12", "M18 6 6 18"],
  style: ["M4 7h9", "M17 7h3", "M4 17h3", "M11 17h9", "M15 4v6", "M9 14v6"],
  arrange: ["M4 4h10v10H4z", "M10 10h10v10H10z"],
};

export type IconName = keyof typeof PATHS;

/** A line icon; the colour is the text colour unless given. */
export const Icon = ({
  name,
  color,
  size = 24,
}: {
  name: IconName;
  color?: string;
  size?: number;
}) => {
  const ui = useUI();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" pointerEvents="none">
      {PATHS[name].map((d) => (
        <Path
          key={d}
          d={d}
          fill="none"
          stroke={color ?? ui.text}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
};
