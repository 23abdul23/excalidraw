import {
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  Alert,
  AppState,
  Linking,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  useDerivedValue,
  useEvent,
  useFrameCallback,
  useSharedValue,
} from "react-native-reanimated";
import { Canvas, createPicture, Picture } from "react-native-skia";

import { scheduleOnRN } from "react-native-worklets";

import {
  COLOR_PALETTE,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  getLineHeight,
  THEME,
} from "@excalidraw/common";
import {
  getElementAbsoluteCoords,
  getFrameLikeTitle,
  isBoundToContainer,
  isFrameLikeElement,
  newElementWith,
} from "@excalidraw/element";

import type {
  ExcalidrawElement,
  NonDeletedExcalidrawElement,
  OrderedExcalidrawElement,
} from "@excalidraw/element/types";

import type {
  ExcalidrawFrameLikeElement,
  ExcalidrawTextElement,
} from "@excalidraw/element/types";

import {
  addKeyListener,
  getClipboardText,
  PenView,
  setClipboardText,
} from "../modules/pen";

import { Files } from "../modules/files";

import { describeError, reportError } from "./errors";
import { canDraw, toPageItem } from "./render/drawElement";
import { drawSelection } from "./render/drawSelection";
import { drawDraft, drawLineDraft } from "./render/drawDraft";
import { drawLaser } from "./render/drawLaser";
import { addLaserPoint, pruneLaser } from "./laser";
import { lineStep, lineToElement } from "./lines";
import { textToElement } from "./texts";
import { sketchToShape } from "./autoshape";
import { bucketFill, getFillColor } from "./bucketFill";
import { TextField } from "./TextField";
import { arrowToElement, getBindDistance, getBindTargets } from "./arrows";
import { drawBindTarget, getBindTargetAt } from "./render/drawBindTarget";
import type { BindTarget } from "./render/drawBindTarget";
import { getTapSize, shapeToElement } from "./shapes";
import { getFileId, pictureToElement, toPictureFile } from "./pictures";
import { embedToElement, getOpenableLink, toEmbedLink } from "./embeds";
import { getColor, setColor, toAndroidColor } from "./colors";
import { copyStyles, hasCopiedStyles, pasteStyles } from "./copyStyles";
import { getSwitchedType, getSwitchTypes, switchShapes } from "./shapeSwitch";
import {
  DEFAULT_ITEM_STYLE,
  getProperty,
  setProperty,
  withItemStyle,
} from "./properties";
import { pickPicture } from "./pickPicture";
import {
  getAddedToFrame,
  getChildIds,
  getFrameTitle,
  isOnFrameTitle,
} from "./frames";
import { decodeImage } from "./render/images";
import {
  getFrame,
  getHandleAt,
  getHandles,
  getSelectionBox,
  isInBoxes,
  isSelectable,
  lassoSelect,
  select,
  TAP_SLOP,
  withLabels,
} from "./selection";
import { generateStrokes } from "./generatedPage";
import { NoteEditor } from "./noteEditor";
import { getPageLayout, getUnion, HOME } from "./bands";
import {
  BAND_HEIGHT,
  drawPage,
  LIGHT_PAGE,
  MAX_BANDS,
  PAGE_WIDTH,
  PageCache,
} from "./pageCache";
import { setPenDown } from "./penActivity";
import { SelectionBar } from "./SelectionBar";
import { ContextMenu } from "./ContextMenu";
import { ArrangeSheet } from "./ArrangeSheet";
import { deselectGroups, getGroupToEdit, selectGroups } from "./groups";
import { getLockedAt, setLocked } from "./locks";
import { duplicateSelected } from "./duplicate";
import { cropImage, getCroppable, resetCrop } from "./crop";
import { getChartChoices, toChart } from "./charts";
import {
  dragArcSide,
  getArcHandles,
  getSelectedEllipse,
  isSlice,
  setArc,
  toPieSlice,
} from "./pieSlice";
import { drawArcHandles, getArcHandleAt } from "./render/drawArcHandles";
import { addFlowNode, getFlowNode, toFlowBox } from "./flowchart";
import { drawFlowKnobs, getFlowKnobAt } from "./render/drawFlowKnobs";
import {
  addPoint,
  deletePoint,
  getEditableLine,
  getLineKnobs,
  moveSegment,
  movePoint,
} from "./pointEdit";
import { drawLineKnobs, getLineKnobAt } from "./render/drawLineKnobs";
import type { LineDrag, LineKnobs } from "./render/drawLineKnobs";
import type { FlowBox, FlowDirection, FlowDrag } from "./render/drawFlowKnobs";
import { addTipText, getTipEnds, getTipKnobAt, getTipTextBox } from "./tipText";
import { drawTipKnobs } from "./render/drawTipKnobs";
import {
  canWrapInFrame,
  getFrameContents,
  getFrameToUnwrap,
  getSelectedFrame,
  removeAllFromFrame,
  wrapInFrame,
} from "./frameCommands";
import {
  getCopied,
  getFileIds,
  parseClipboardText,
  placePasted,
  toClipboardText,
} from "./clipboard";
import { getElementAt } from "./hitTest";
import {
  DEFAULT_PEN,
  ERASER_WIDTH,
  getBrushWidth,
  strokeToElement,
} from "./strokes";
import { TestPanel } from "./TestPanel";
import { FileSheet } from "./FileSheet";
import { getPastedPicture, sortDropped } from "./droppedFiles";
import { LibrarySheet } from "./LibrarySheet";
import { placeItem } from "./library";
import { getExportScene } from "./exportActions";
import { getUI, ThemeContext, toShown } from "./theme";
import { isShape, Toolbar } from "./Toolbar";
import { ZoomBar } from "./ZoomBar";
import { Button } from "./Button";
import {
  fitBounds,
  isAnyVisible,
  MAX_SCALE,
  stepScale,
  zoomAround,
} from "./zoom";
import { moveSelected, transformSelected } from "./transform";
import { getPressure, setPressure } from "./style";
import { GRID_COLORS, GRID_SIZE, snapToGrid } from "./grid";
import { drawSnapLines, getSnapTargets, snapMove } from "./snapping";
import { useSettings } from "./settings";
import { colorPins, fontPins, toPins } from "./pins";
import { editText, getEditBox, getTextToEdit } from "./editText";
import { getFixedWidthTexts, resetTextWidth } from "./textWidth";
import {
  addLabel,
  bindText,
  canTakeLabel,
  getLabelBox,
  getTextsToWrap,
  getTextToBind,
  hasLabel,
  unbindText,
  wrapInContainers,
} from "./labels";
import { getColorAt, setEyedropper, useEyedropper } from "./eyedropper";
import { EyedropperBar } from "./EyedropperBar";
import { drawLoupe } from "./render/drawLoupe";
import { MainMenu } from "./MainMenu";
import { CanvasColors, getPaperColor } from "./CanvasColors";
import { StatsPanel } from "./StatsPanel";
import { getStats, setStat } from "./stats";
import { getToolHint, TOOL_NAMES } from "./toolHints";
import { CommandPalette } from "./CommandPalette";
import { HelpSheet } from "./HelpSheet";
import { AboutSheet } from "./AboutSheet";
import { MermaidSheet } from "./MermaidSheet";
import { placeOnTop } from "./place";
import { TextButton } from "./TextSheet";
import { getCopiedText, getTextStyle, setTextStyle } from "./textStyle";
import {
  drawBadges,
  getBadgeAt,
  getLinkedId,
  isWebLink,
  toElementLink,
  toLink,
} from "./links";

import { getKeyCommand, KEYS_HELP } from "./keys";
import { search } from "./search";
import { SearchPanel } from "./SearchPanel";
import { Minimap } from "./Minimap";
import { ComponentBar } from "./ComponentBar";
import { MovableBar } from "./MovableBar";
import { toEdge } from "./bars";
import { offsetRepeat, placeComponent } from "./systemDesign";
import { getComponentPicture } from "./render/componentPreview";

import type { LinkBadge } from "./links";

import type { ArcDrag, ArcHandles } from "./render/drawArcHandles";
import type { TipEnd } from "./tipText";

import type { SkImage, SkPicture } from "react-native-skia";
import type { ComponentRef } from "react";

import type {
  PagePosition,
  PenPoint,
  PenStroke,
  PenViewRef,
} from "../modules/pen";
import type { SaveStatus } from "./noteEditor";
import type { MenuItem } from "./ContextMenu";
import type { Layer, PageItem } from "./pageCache";
import type { SelectionDrag, SelectionMove } from "./render/drawSelection";
import type { ShapeDraft } from "./render/drawDraft";
import type { LineDraft, LineEnd } from "./lines";
import type { ShapeKind } from "./shapes";
import type { PictureSource } from "./pickPicture";
import type { DragPhase } from "./DragOut";
import type { SelectionBox } from "./selection";
import type { NoteSession, StoredFile } from "./storage/notes";
import type { Tool } from "./Toolbar";
import type { LabelChange } from "./labels";
import type { SwitchType } from "./shapeSwitch";
import type { KeyPress } from "../modules/pen";
import type { Settings, SettingsStore } from "./settings";
import type { SnapTargets } from "./snapping";
import type { MainMenuItem } from "./MainMenu";
import type { FileNote } from "./FileSheet";
import type { Document, DroppedItem } from "../modules/files";
import type { PictureData } from "./droppedFiles";
import type { Command } from "./CommandPalette";
import type { SystemDesignComponent } from "./systemDesign";
import type { LibraryStore } from "./library";
import type { LibraryItem } from "./storage/notes";

const AnimatedPenView = Animated.createAnimatedComponent(PenView);

/** O04: two taps closer in time than this, in ms, are a double tap */
const DOUBLE_TAP_TIME = 500;

/** A function that stays the same and calls the latest `callback`: worklets
 * keep the functions they were made with. */
const useStable = <Args extends unknown[]>(
  callback: (...args: Args) => void,
) => {
  const latest = useRef(callback);
  latest.current = callback;
  return useState(
    () =>
      (...args: Args) =>
        latest.current(...args),
  )[0];
};

const WARNINGS: Partial<Record<SaveStatus, string>> = {
  failed: "Not saved! Keep the app open: it tries again.",
  outvoted: "Not all changes were saved. Please restart the app.",
};

/** The page of a note, or of a scene that is never saved. Its elements are
 * drawn by their ids. */
export const Editor = ({
  note,
  startTool = "pen",
  settings: savedSettings,
  settingsStore,
  onOpenFile,
  libraryStore,
}: {
  note: Pick<NoteSession, "elements" | "save" | "getFile" | "saveFile"> &
    Partial<Pick<NoteSession, "appState" | "saveAppState">> &
    FileNote;
  startTool?: Tool["kind"];
  /** as stored; the defaults if not given */
  settings?: Settings;
  /** where changed settings are saved; none for a demo */
  settingsStore?: SettingsStore;
  /** E01: a file to open as a new note */
  onOpenFile?: (document: Document, canWrite: boolean) => void;
  /** B01: where the library is kept; none for a demo */
  libraryStore?: LibraryStore;
}) => {
  // Kept while the note is open: drawing everything again would cost time.
  // shortcut: a change of the system's theme shows when a note opens next.
  const [theme] = useState(useContext(ThemeContext));
  const ui = getUI(theme);
  /** V06: the note's canvas colour, as the website keeps it */
  const [canvasColor, setCanvasColor] = useState(
    note.appState?.viewBackgroundColor ?? LIGHT_PAGE.paper,
  );
  const colors = useMemo(
    () => ({
      paper: toShown(getPaperColor(canvasColor), theme),
      margin: toShown(LIGHT_PAGE.margin, theme),
    }),
    [canvasColor, theme],
  );
  const penRef = useRef<PenViewRef>(null);
  const [tool, setTool] = useState<Tool>({
    ...DEFAULT_PEN,
    kind: startTool,
    isAdding: false,
    keepRatio: false,
    fromCenter: false,
    isBox: false,
    fingerDraws: false,
    keepsTool: true,
    hasPressure: false,
    background: COLOR_PALETTE.transparent,
    style: DEFAULT_ITEM_STYLE,
  });
  const [isTesting, setIsTesting] = useState(false);
  const [settings, changeSettings] = useSettings(savedSettings, settingsStore);
  // S03: the pins of this device, saved as they change
  useEffect(
    () =>
      [
        colorPins.connect(toPins(settings.pinnedColors), (pins) =>
          changeSettings({ pinnedColors: [...pins] }),
        ),
        fontPins.connect(toPins(settings.pinnedFonts), (pins) =>
          changeSettings({ pinnedFonts: [...pins] }),
        ),
      ].reduce((a, b) => () => {
        a();
        b();
      }),
    // (only the saved pins: later ones are the store's)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  /** V03: only the page, and a way out; for this session */
  const [isZen, setIsZen] = useState(false);
  /** V04: read only: the pen scrolls, nothing changes; for this session */
  const [isViewMode, setIsViewMode] = useState(false);
  /** V07: the stats panel is open */
  const [isStats, setIsStats] = useState(false);
  /** V11: the gestures and keys */
  const [isHelp, setIsHelp] = useState(false);
  const [isAbout, setIsAbout] = useState(false);
  const [isMermaid, setIsMermaid] = useState(false);
  /** L03: the search field is open */
  const [isSearching, setIsSearching] = useState(false);
  /** L05: the command palette is open */
  const [isPalette, setIsPalette] = useState(false);
  /** V01: what is drawn or moved snaps to it; 0 without the grid */
  const gridSize = useSharedValue(0);
  /** V02: what a move snaps to, from when it starts */
  const snapTargets = useSharedValue<SnapTargets | null>(null);
  const snapLines = useSharedValue<number[]>([]);
  /** SD06: the component being dragged onto the page, where it is */
  const componentDrag = useSharedValue<{
    picture: SkPicture;
    x: number;
    y: number;
  } | null>(null);
  /** SD09: in the System Design mode with "pen only", fingers never select */
  const isPenOnly = useSharedValue(false);
  /** L01, L02: where the links' badges are */
  const linkBadges = useSharedValue<LinkBadge[]>([]);
  /** SD13: where the component bar is */
  const barEdge = toEdge(settings.componentBarEdge, "top");
  /** SD06: how many were placed in a row at the middle of this view */
  const repeats = useRef({ view: "", count: 0 });
  const [isFileOpen, setIsFileOpen] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const pageRef = useRef<ComponentRef<typeof View>>(null);
  // where the page view is in the window, for drags out of the toolbar
  const pageAt = useRef({ x: 0, y: 0 });
  /** around everything shown so far; it only grows */
  const [elementBounds, setElementBounds] = useState(HOME);

  const position = useSharedValue<PagePosition>({
    x: 0,
    y: 0,
    scale: 1,
    isMoving: false,
  });
  const topBand = useSharedValue(0);
  const selectionBoxes = useSharedValue<SelectionBox[]>([]);
  const selectionDrag = useSharedValue<SelectionDrag | null>(null);
  const selectionMove = useSharedValue<SelectionMove | null>(null);
  // (for the worklet)
  const keepRatio = useSharedValue(false);
  const isBox = useSharedValue(false);
  const shapeKind = useSharedValue<ShapeKind | null>(null);
  const shapeColor = useSharedValue("");
  const shapeDraft = useSharedValue<ShapeDraft | null>(null);
  const lineKind = useSharedValue<"line" | "arrow" | null>(null);
  const lineDraft = useSharedValue<LineDraft | null>(null);
  /** R01: the shapes a new arrow can bind to, and its end's target */
  const bindTargets = useSharedValue<BindTarget[]>([]);
  const bindTarget = useSharedValue<BindTarget | null>(null);
  /** T09: the laser trail, and when it was last drawn; never saved */
  const isLaser = useSharedValue(false);
  const laserTrail = useSharedValue<number[]>([]);
  const laserNow = useSharedValue(0);
  // (fades the trail, frame by frame, while there is one)
  const laserFrames = useFrameCallback(() => {
    if (laserTrail.value.length > 0) {
      const now = Date.now();
      laserTrail.value = pruneLaser(laserTrail.value, now);
      laserNow.value = now;
    }
  }, false);
  /** a tool that acts where the pen or a finger taps */
  const isTapTool = useSharedValue(false);
  /** where the pen came down with a tap tool */
  const tapDown = useSharedValue<{ x: number; y: number } | null>(null);
  /** where new text is being typed, or the frame being renamed */
  const [typing, setTyping] = useState<{
    x: number;
    y: number;
    scale: number;
    frame?: ExcalidrawFrameLikeElement;
    /** a web address for a new embed (T16) */
    isLink?: boolean;
    /** X01: how wide the text being changed wraps */
    width?: number;
    /** X01: the text being changed, hidden meanwhile */
    text?: ExcalidrawTextElement;
    /** X06: the shape or arrow a new label is typed in */
    labelFor?: NonDeletedExcalidrawElement;
    /** L01: the link of these elements, being changed */
    linkFor?: string[];
    /** X08: the arrow end a new text is typed at */
    tip?: {
      arrow: NonDeletedExcalidrawElement;
      startOrEnd: TipEnd["startOrEnd"];
      textAlign: string;
    };
  } | null>(null);
  const typingAt = useRef(typing);
  const typed = useRef("");
  /** a line or arrow of several points is being drawn: "Done" ends it */
  const [isLineOpen, setIsLineOpen] = useState(false);
  const fromCenter = useSharedValue(false);
  /** how the selected elements look, to move them */
  const selectionPictures = useSharedValue<SkPicture[]>([]);
  /** O11: the selected wedge's side knobs, and the one being dragged */
  const arcHandles = useSharedValue<ArcHandles | null>(null);
  const arcDrag = useSharedValue<ArcDrag | null>(null);
  /** R07: the selected flowchart shape's box for its "+" knobs, and the knob
   * being dragged */
  const flowBox = useSharedValue<FlowBox | null>(null);
  const flowDrag = useSharedValue<FlowDrag | null>(null);
  /** R05, R06: the knobs of the line or arrow whose points are edited, and
   * the one being dragged */
  const lineKnobs = useSharedValue<LineKnobs | null>(null);
  const lineDrag = useSharedValue<LineDrag | null>(null);
  /** X08: the selected arrow's free ends, with a "+T" knob each */
  const tipEnds = useSharedValue<TipEnd[]>([]);
  const selectedIds = useRef<ReadonlySet<string>>(new Set());
  /** O04: the group whose elements are selected one by one */
  const editingGroupId = useRef<string | null>(null);
  /** the element of the last tap in Select, and when */
  const lastTap = useRef<{ id: string; time: number } | null>(null);
  const [hasSelection, setHasSelection] = useState(false);
  /** where the long-press menu is open, in page coordinates */
  const [menuAt, setMenuAt] = useState<{
    x: number;
    y: number;
    /** O05: the locked elements held, to unlock */
    lockedIds?: Set<string>;
  } | null>(null);
  const [isArranging, setIsArranging] = useState(false);
  /** O12: the charts that pasted numbers can make, offered where pasted */
  const [choice, setChoice] = useState<{
    at: { x: number; y: number };
    items: MenuItem[];
  } | null>(null);
  /** O10: the image being cropped: its handles crop it */
  const croppingId = useRef<string | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  /** R05: the line or arrow whose points are edited */
  const lineEditId = useRef<string | null>(null);
  const [isEditingLine, setIsEditingLine] = useState(false);
  const layers = useSharedValue<Layer[]>([]);
  // S04: picking a colour from the page, and where the pen is meanwhile
  const eyedropper = useEyedropper();
  const isEyedropping = useSharedValue(false);
  const eyedropAt = useSharedValue<{ x: number; y: number } | null>(null);
  useEffect(() => {
    isEyedropping.value = !!eyedropper;
    eyedropAt.value = null;
  }, [eyedropper, isEyedropping, eyedropAt]);
  // (not for the next note)
  useEffect(() => () => setEyedropper(null), []);

  const [cache] = useState(
    () =>
      new PageCache((newLayers) => (layers.value = newLayers), colors.paper),
  );
  const onPosition = useStable((newPosition: PagePosition) => {
    cache.setPosition(newPosition);
    if (!newPosition.isMoving) {
      checkContent();
    }
  });
  /** whether some content is on the screen, or there is none */
  const [isContentVisible, setIsContentVisible] = useState(true);
  /** V13: nothing is drawn yet: the welcome hints show */
  const [isEmpty, setIsEmpty] = useState(note.elements.length === 0);

  /** what is on the page, and the version of the element it shows */
  const shown = useRef(
    new Map<
      string,
      {
        item: PageItem;
        element: NonDeletedExcalidrawElement;
        image: SkImage | null | undefined;
      }
    >(),
  );
  /** decoded images, by file id; loaded once an element needs them */
  const images = useRef(new Map<string, SkImage | null>());
  const loadingImages = useRef(new Set<string>());
  /** strokes of the test panel, which are never saved */
  const generated = useRef<PageItem[]>([]);
  const received = useRef({ strokes: 0, points: 0 });

  // an empty screen around the content; in steps, as a change costs a redraw
  const { page, content, minScale } = useMemo(
    () => getPageLayout(elementBounds, size, BAND_HEIGHT, MAX_BANDS),
    [elementBounds, size],
  );

  useEffect(() => {
    cache.setView({ ...size, page, content });
  }, [cache, size, page, content]);

  useEffect(() => {
    isPenOnly.value = settings.isSystemDesign && !tool.fingerDraws;
  }, [isPenOnly, settings.isSystemDesign, tool.fingerDraws]);

  useEffect(() => {
    gridSize.value = settings.isGrid ? GRID_SIZE : 0;
    cache.setBackground(
      colors.paper,
      settings.isGrid
        ? {
            bold: toShown(GRID_COLORS.bold, theme),
            regular: toShown(GRID_COLORS.regular, theme),
          }
        : null,
    );
  }, [cache, colors, theme, gridSize, settings.isGrid]);

  const show = (added: PageItem[]) => {
    cache.add(added);
    setElementBounds((prev) => {
      const next = added.reduce(
        (all, { bounds }) => getUnion(all, bounds),
        prev,
      );
      return next.left < prev.left ||
        next.top < prev.top ||
        next.right > prev.right ||
        next.bottom > prev.bottom
        ? next
        : prev;
    });
  };

  const [, refresh] = useReducer((count: number) => count + 1, 0);

  /** Loads the image of a file, then draws the elements that show it. */
  const loadImage = (fileId: string) => {
    if (loadingImages.current.has(fileId)) {
      return;
    }
    loadingImages.current.add(fileId);
    note
      .getFile(fileId)
      .then((file) => {
        images.current.set(fileId, file && decodeImage(file));
        update(
          editor.getIds().filter((id) => {
            const element = editor.getElement(id);
            return element?.type === "image" && element.fileId === fileId;
          }),
        );
      })
      .catch(reportError)
      .finally(() => loadingImages.current.delete(fileId));
  };

  /** Makes the page show these elements as they are now. */
  const update = (changedIds: string[]) => {
    // (what is in a frame is drawn cut to it: changed with it)
    const frameIds = new Set(
      changedIds.filter((id) => {
        const element = editor.getElement(id) ?? shown.current.get(id)?.element;
        return element && isFrameLikeElement(element);
      }),
    );
    const ids = frameIds.size
      ? [
          ...new Set([
            ...changedIds,
            ...getChildIds(frameIds, getShownElements()),
          ]),
        ]
      : changedIds;
    const added: PageItem[] = [];
    const removed: PageItem[] = [];
    for (const id of ids) {
      const element = editor.getElement(id);
      const old = shown.current.get(id);
      const fileId = element?.type === "image" ? element.fileId : null;
      if (fileId && !images.current.has(fileId)) {
        loadImage(fileId);
      }
      const image = fileId ? images.current.get(fileId) : undefined;
      if (old?.element === element && old.image === image) {
        continue;
      }
      if (old) {
        shown.current.delete(id);
        removed.push(old.item);
      }
      if (element && canDraw(element)) {
        const item = toPageItem(
          element,
          editor.getElementsMap(),
          images.current,
          theme,
        );
        shown.current.set(id, { item, element, image });
        added.push(item);
      }
    }
    if (removed.length) {
      cache.remove(removed);
    }
    if (added.length) {
      show(added);
    }
    checkContent();
  };

  /** L01, L02: the badges of the links, but on what is selected (as on the
   * website: its menu has them) */
  const updateBadges = () => {
    const map = editor.getElementsMap();
    linkBadges.value = [...shown.current.values()].flatMap(({ element }) =>
      element.link && !selectedIds.current.has(element.id)
        ? [
            {
              id: element.id,
              bounds: getElementAbsoluteCoords(element, map).slice(0, 4) as [
                number,
                number,
                number,
                number,
              ],
              angle: element.angle,
              isElementLink: getLinkedId(element.link) !== null,
            },
          ]
        : [],
    );
  };

  /** L01, L02: a tap on a badge: shows the element linked to, or opens the
   * web address in the browser once asked */
  const openLink = useStable((id: string) => {
    const link = editor.getElement(id)?.link;
    if (!link) {
      return;
    }
    const targetId = getLinkedId(link);
    if (targetId !== null) {
      const found = editor.getElement(targetId);
      // (a label shows its shape)
      const target = (found?.type === "text" && found.containerId) || targetId;
      const item = shown.current.get(target)?.item;
      if (!item) {
        showHint("What this links to isn't in this note");
        return;
      }
      showPosition(fitBounds(item.bounds, size, minScale, 1));
      if (!isViewMode) {
        changeTool({ ...tool, kind: "select" });
        setSelection([target]);
      }
      return;
    }
    if (!isWebLink(link)) {
      showHint("Only web addresses (http or https) open");
      return;
    }
    Alert.alert("Open this link?", link, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Open",
        onPress: () => Linking.openURL(link).catch(reportError),
      },
    ]);
  });

  /** L01: asks for the link of the selected elements */
  const askForElementLink = () => {
    finishText(true);
    const ids = [...selectedIds.current];
    const center = getViewCenter();
    typed.current = editor.getElement(ids[0])?.link ?? "";
    typingAt.current = {
      x: center.x - 150 / position.value.scale,
      y: center.y,
      scale: position.value.scale,
      linkFor: ids,
    };
    setTyping(typingAt.current);
  };

  const checkContent = () => {
    updateBadges();
    setIsEmpty(shown.current.size === 0);
    setIsContentVisible(
      shown.current.size === 0 ||
        !size.width ||
        isAnyVisible(
          [...shown.current.values()].map(({ item }) => item.bounds),
          position.value,
          size,
        ),
    );
  };

  const showPosition = ({ x, y, scale }: Omit<PagePosition, "isMoving">) =>
    penRef.current?.show(x, y, scale).catch(reportError);

  const zoom = (direction: 1 | -1) =>
    showPosition(
      zoomAround(
        position.value,
        size,
        stepScale(position.value.scale, direction, minScale),
      ),
    );

  /** Shows the selection, or everything; the old page if there is nothing. */
  const fit = () => {
    const ids = selectedIds.current;
    const bounds = [...shown.current]
      .filter(([id]) => !ids.size || ids.has(id))
      .map(([, { item }]) => item.bounds);
    showPosition(
      bounds.length
        ? fitBounds(
            bounds.reduce(getUnion),
            size,
            minScale,
            // (never larger than 100% for everything)
            ids.size ? MAX_SCALE : 1,
          )
        : { x: Math.max((size.width - PAGE_WIDTH) / 2, 0), y: 0, scale: 1 },
    );
  };

  /** bottom to top */
  const getShownElements = () =>
    editor.getIds().flatMap((id) => {
      const element = editor.getElement(id);
      return element ? [element] : [];
    });

  /** Selects these elements, of those still there. */
  const setSelection = (ids: Iterable<string>) => {
    const elementsMap = editor.getElementsMap();
    // O04: whole groups, as on the website
    const grouped = selectGroups(
      getShownElements(),
      new Set(ids),
      editingGroupId.current,
    );
    editingGroupId.current = grouped.editingGroupId;
    const elements = [...grouped.ids].flatMap((id) => {
      const element = editor.getElement(id);
      return element ? [element] : [];
    });
    selectedIds.current = new Set(elements.map(({ id }) => id));
    setHasSelection(elements.length > 0);
    updateBadges();
    if (!elements.length) {
      setIsArranging(false);
    }
    if (
      croppingId.current &&
      (elements.length !== 1 || elements[0].id !== croppingId.current)
    ) {
      croppingId.current = null;
      setIsCropping(false);
    }
    // (the selection bar shows the properties of what is selected)
    refresh();
    const ellipse = getSelectedEllipse(elements);
    arcHandles.value = ellipse && getArcHandles(ellipse);
    const editLine = lineEditId.current ? getEditableLine(elements) : null;
    if (lineEditId.current && editLine?.id !== lineEditId.current) {
      lineEditId.current = null;
      setIsEditingLine(false);
    }
    lineKnobs.value =
      editLine && editLine.id === lineEditId.current
        ? getLineKnobs(editLine, elementsMap)
        : null;
    const flowNode = getFlowNode(elements);
    flowBox.value = flowNode && toFlowBox(flowNode);
    // (not while its points are edited)
    tipEnds.value = lineKnobs.value ? [] : getTipEnds(elements, elementsMap);
    selectionBoxes.value = elements.map((element) =>
      getSelectionBox(element, elementsMap),
    );
    // (a frame moves what is in it)
    const children = getChildIds(
      new Set(elements.filter(isFrameLikeElement).map(({ id }) => id)),
      getShownElements(),
    ).flatMap((id) => editor.getElement(id) ?? []);
    // (a crop's preview is its box only)
    selectionPictures.value = croppingId.current
      ? []
      : withLabels([...elements, ...children], (id) =>
          editor.getElement(id),
        ).flatMap((element) =>
          canDraw(element)
            ? [toPageItem(element, elementsMap, images.current, theme).picture]
            : [],
        );
  };

  const [editor] = useState(
    () =>
      new NoteEditor(note, (ids) => {
        update(ids);
        // (undo can take selected elements away, or move them)
        if (ids.some((id) => selectedIds.current.has(id))) {
          setSelection(selectedIds.current);
        }
        refresh();
      }),
  );

  /** Without "Keep tool", selects what was drawn, in Select (the website's
   * default). */
  const afterDrawing = (id: string) => {
    if (!tool.keepsTool) {
      changeTool({ ...tool, kind: "select" });
      setSelection([id]);
    }
  };

  const addLine = useStable((end: LineEnd, isByPen = true) => {
    const { arrow: element, changed } =
      tool.kind === "arrow"
        ? arrowToElement(
            end,
            tool.color,
            getShownElements(),
            position.value.scale,
            tool.isDoubleArrow,
            !tool.isUnbound,
          )
        : {
            arrow: lineToElement(end, tool.color, tool.background),
            changed: [],
          };
    editor
      .add(withItemStyle(element, tool.style, tool.width), changed)
      .catch(reportError);
    // drawn by now
    if (lineDraft.value?.isDone) {
      lineDraft.value = null;
    }
    if (isByPen) {
      afterDrawing(element.id);
    }
  });

  /** Makes the line of several points being drawn, if it has 2 or more. */
  const finishLine = useStable((isByPen = false) => {
    const draft = lineDraft.value;
    lineDraft.value = null;
    setIsLineOpen(false);
    if (draft && !draft.isDone && draft.points.length >= 4) {
      addLine({ points: draft.points, isClosed: false }, isByPen);
    }
  });

  /** Adds the text being typed, if any; `isByUser` when it is done with. */
  const finishText = useStable((isByUser = false) => {
    const at = typingAt.current;
    if (!at) {
      return;
    }
    typingAt.current = null;
    setTyping(null);
    if (at.frame) {
      const frame = editor.getElement(at.frame.id);
      const name = typed.current.trim() || null;
      if (frame && isFrameLikeElement(frame) && name !== frame.name) {
        editor.transform([newElementWith(frame, { name })])?.catch(reportError);
      }
      return;
    }
    if (at.linkFor) {
      const link = toLink(typed.current);
      if (link === null) {
        showHint("Only web addresses (http or https) or links to elements");
        return;
      }
      editor
        .transform(
          at.linkFor.flatMap((id) => {
            const element = editor.getElement(id);
            return element && (element.link ?? "") !== link
              ? [newElementWith(element, { link: link || null })]
              : [];
          }),
        )
        ?.catch(reportError);
      return;
    }
    if (at.labelFor) {
      if (typed.current.trim()) {
        const { added, changed } = addLabel(
          getShownElements(),
          at.labelFor.id,
          typed.current,
        );
        editor.addAll(added, changed).catch(reportError);
      }
      return;
    }
    if (at.tip) {
      const { added, changed } = addTipText(
        getShownElements(),
        at.tip.arrow.id,
        at.tip.startOrEnd,
        typed.current,
      );
      if (added.length) {
        editor.addAll(added, changed).catch(reportError);
      }
      return;
    }
    if (at.text) {
      const { id } = at.text;
      const changed = typed.current.trim()
        ? editText(getShownElements(), id, typed.current)
        : null;
      if (!changed) {
        // (emptied: gone, as on the website)
        editor.delete([id])?.catch(reportError);
      } else if (changed.length) {
        editor.transform(changed)?.catch(reportError);
      } else {
        update([id]);
      }
      return;
    }
    if (at.isLink) {
      const link = toEmbedLink(typed.current);
      if (link) {
        const embed = embedToElement(link, getViewCenter());
        editor.add(embed).catch(reportError);
        afterDrawing(embed.id);
      } else if (typed.current.trim()) {
        showHint("That isn't a web address");
      }
      return;
    }
    const element = textToElement(typed.current, at, tool.color);
    if (element) {
      editor.add(element).catch(reportError);
      if (isByUser) {
        afterDrawing(element.id);
      }
    }
  });

  /** X01: opens a text, or a label, to change it where it is */
  const startEditText = (text: ExcalidrawTextElement) => {
    finishText(true);
    setSelection([]);
    // (the field shows it meanwhile)
    const old = shown.current.get(text.id);
    shown.current.delete(text.id);
    if (old) {
      cache.remove([old.item]);
    }
    const box = getEditBox(text, editor.getElementsMap());
    typed.current = text.originalText;
    typingAt.current = { ...box, scale: position.value.scale, text };
    setTyping(typingAt.current);
  };

  /** X06: opens a field to type a new label of a shape or arrow */
  const startLabel = (container: NonDeletedExcalidrawElement) => {
    finishText(true);
    setSelection([]);
    typed.current = "";
    typingAt.current = {
      ...getLabelBox(container),
      scale: position.value.scale,
      labelFor: container,
    };
    setTyping(typingAt.current);
  };

  /** X08: opens a field to type a new text at the selected arrow's end */
  const startTipText = useStable((startOrEnd: TipEnd["startOrEnd"]) => {
    const [arrow] = getSelected();
    const box =
      arrow && getTipTextBox(arrow, startOrEnd, editor.getElementsMap());
    if (!box) {
      return;
    }
    finishText(true);
    setSelection([]);
    typed.current = "";
    const { textAlign, ...at } = box;
    typingAt.current = {
      ...at,
      scale: position.value.scale,
      tip: { arrow, startOrEnd, textAlign },
    };
    setTyping(typingAt.current);
  });

  /** A tap with the text tool: ends the text being typed, changes the text
   * tapped (or types a shape's new label), or starts one. */
  const tapText = useStable((x: number, y: number) => {
    if (typingAt.current) {
      finishText(true);
      return;
    }
    const hit = getElementAt(
      getShownElements(),
      { x, y },
      { zoom: position.value.scale, isFinger: false },
    );
    const text = hit && getTextToEdit(hit, editor.getElementsMap());
    if (text) {
      startEditText(text);
      return;
    }
    if (hit && canTakeLabel(hit, getShownElements())) {
      startLabel(hit);
      return;
    }
    typed.current = "";
    typingAt.current = { x, y, scale: position.value.scale };
    setTyping(typingAt.current);
  });

  /** the middle of what is shown, on the page */
  const getViewCenter = () => {
    const { x, y, scale } = position.value;
    return {
      x: (size.width / 2 - x) / scale,
      y: (size.height / 2 - y) / scale,
    };
  };

  /** T16: asks for the web address of a new embed */
  const askForLink = () => {
    finishText(true);
    const center = getViewCenter();
    typed.current = "";
    typingAt.current = {
      x: center.x - 150 / position.value.scale,
      y: center.y,
      scale: position.value.scale,
      isLink: true,
    };
    setTyping(typingAt.current);
  };

  /** T15: a tap on a frame's name opens it to rename */
  const renameFrame = (frame: ExcalidrawFrameLikeElement) => {
    finishText(true);
    const title = getFrameTitle(frame, theme);
    // (left as it was, a default name stays the default)
    typed.current = frame.name ?? "";
    typingAt.current = {
      x: title.x,
      y: title.y + title.height / 2,
      scale: position.value.scale,
      frame,
    };
    setTyping(typingAt.current);
  };

  /** a short message about what a tap did not do */
  const [hint, setHint] = useState<string | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const showHint = (message: string) => {
    setHint(message);
    clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(null), 3000);
  };

  /** T18: a photo from the picker or the camera, in the middle of the view */
  const addPicture = async (source: PictureSource) => {
    try {
      const picked = await pickPicture(source);
      if (!picked) {
        return;
      }
      if ("error" in picked) {
        showHint(picked.error);
        return;
      }
      await placePicture(picked);
    } catch (error) {
      reportError(error);
    }
  };

  /** a picture centred on this point of the page (the view's middle) */
  const placePicture = async (
    { image, mimeType }: PictureData,
    center = getViewCenter(),
  ) => {
    const { file, width, height } = await toPictureFile(image, mimeType);
    const fileId = await getFileId(file.bytes);
    // (stored before anything shows it)
    await note.saveFile(fileId, file);
    images.current.set(fileId, decodeImage(file));
    const { scale } = position.value;
    const element = pictureToElement(
      fileId,
      { width, height },
      {
        x: center.x - size.width / scale / 2,
        y: center.y - size.height / scale / 2,
        width: size.width / scale,
        height: size.height / scale,
      },
    );
    await editor.add(element);
    afterDrawing(element.id);
    return element;
  };

  /** B01: a library item in the middle of the view, selected */
  const placeLibraryItem = (item: LibraryItem) => {
    const placed = placeItem(
      item,
      getViewCenter(),
      // (above the deleted ones too, which undo can bring back)
      [...editor.getElementsMap().values()].at(-1) as
        | OrderedExcalidrawElement
        | undefined,
    );
    if (!placed.length) {
      showHint("This item can't be shown here");
      return;
    }
    editor.addAll(placed).catch(reportError);
    changeTool({ ...tool, kind: "select" });
    setSelection(
      placed
        .filter((element) => !isBoundToContainer(element))
        .map(({ id }) => id),
    );
  };

  /** E05: a picture copied in another app */
  const pastePicture = async () => {
    try {
      const pasted = await getPastedPicture();
      if ("error" in pasted) {
        showHint(pasted.error);
      } else {
        await placePicture(pasted);
      }
    } catch (error) {
      reportError(error);
    }
  };

  /** E05: pictures dropped where they are let go; scene files are opened */
  const onDrop = useStable(
    async ({ x, y, items }: { x: number; y: number; items: DroppedItem[] }) => {
      try {
        if (isViewMode) {
          return;
        }
        const { pictures, files, unreadable } = await sortDropped(items);
        const { x: left, y: top, scale } = position.value;
        const at = {
          x: (x - pageAt.current.x - left) / scale,
          y: (y - pageAt.current.y - top) / scale,
        };
        for (const [i, picture] of pictures.entries()) {
          // (several, a little apart)
          await placePicture(picture, { x: at.x + 20 * i, y: at.y + 20 * i });
        }
        if (unreadable) {
          showHint("This picture can't be read");
        }
        if (files[0]) {
          onOpenFile?.(files[0], false);
        }
      } catch (error) {
        reportError(error);
      }
    },
  );

  useEffect(() => {
    Files.watchDrops().catch(reportError);
    const subscription = Files.addListener("onDrop", onDrop);
    return () => subscription.remove();
  }, [onDrop]);

  const fillAt = (x: number, y: number) => {
    const elements = getShownElements();
    const result = bucketFill(
      { x, y },
      elements,
      getElementAt(
        elements,
        { x, y },
        {
          zoom: position.value.scale,
          isFinger: false,
          selectedIds: selectedIds.current,
        },
      ),
      tool.background === COLOR_PALETTE.transparent
        ? getFillColor(tool.color)
        : tool.background,
    );
    if (!result) {
      return;
    }
    if ("error" in result) {
      showHint(result.error);
    } else if ("restyle" in result) {
      editor.transform([result.restyle])?.catch(reportError);
    } else {
      // (the tool stays on, as on the website)
      editor.add(result.add, [], result.belowId).catch(reportError);
    }
  };

  const pickColorAt = useStable((x: number, y: number, isFinger: boolean) => {
    const color =
      eyedropper &&
      getColorAt(getShownElements(), { x, y }, eyedropper.key, {
        zoom: position.value.scale,
        isFinger,
      });
    // (nothing there: try again)
    if (eyedropper && color) {
      setEyedropper(null);
      eyedropper.onPick(color);
    }
  });

  const onTap = useStable((x: number, y: number) =>
    tool.kind === "fill" ? fillAt(x, y) : tapText(x, y),
  );

  // V12: a hardware keyboard's shortcuts (never while typing)
  const onKey = useStable((key: KeyPress) => {
    const found = getKeyCommand(key);
    if (!found || typingAt.current) {
      return;
    }
    if ("tool" in found) {
      if (!isViewMode) {
        // (A is the plain arrow, as on the website)
        changeTool({ ...tool, kind: found.tool, isDoubleArrow: false });
      }
      return;
    }
    const edits: Record<string, () => void> = {
      // (SD12)
      lasso: () => changeTool({ ...tool, kind: "select", isBox: false }),
      doubleArrow: () =>
        changeTool({ ...tool, kind: "arrow", isDoubleArrow: true }),
      undo: () => editor.undo(),
      redo: () => editor.redo(),
      delete: deleteSelected,
      selectAll: () =>
        setSelection(
          getShownElements()
            .filter(isSelectable)
            .map(({ id }) => id),
        ),
      deselect: () => setSelection([]),
    };
    const views: Record<string, () => void> = {
      zoomIn: () => zoom(1),
      zoomOut: () => zoom(-1),
      zoomReset: () => showPosition(zoomAround(position.value, size, 1)),
      fit,
      zen: () => setIsZen(!isZen),
      viewMode: () =>
        isViewMode
          ? setIsViewMode(false)
          : mainMenuItems.find(({ label }) => label === "View mode")?.onPress(),
      grid: () => changeSettings({ isGrid: !settings.isGrid }),
      snapping: () => changeSettings({ isSnapping: !settings.isSnapping }),
      stats: () => setIsStats(!isStats),
      help: () => setIsHelp(!isHelp),
      search: () => setIsSearching(true),
      commands: () => setIsPalette(true),
    };
    if (found.command in views) {
      views[found.command]();
    } else if (!isViewMode) {
      edits[found.command]();
    }
  });
  useEffect(() => {
    const subscription = addKeyListener(onKey);
    return () => subscription.remove();
  }, [onKey]);

  // (Android may close the app while it is away, and nothing else saves it)
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        finishLine();
        finishText();
      }
    });
    return () => {
      subscription.remove();
      finishLine();
      finishText();
    };
  }, [finishLine, finishText]);

  const changeTool = (newTool: Tool) => {
    if (newTool.kind !== tool.kind) {
      finishLine();
      finishText();
    }
    isTapTool.value = newTool.kind === "text" || newTool.kind === "fill";
    isLaser.value = newTool.kind === "laser";
    laserFrames.setActive(newTool.kind === "laser");
    laserTrail.value = [];
    lineKind.value =
      newTool.kind === "line" || newTool.kind === "arrow" ? newTool.kind : null;
    bindTargets.value =
      newTool.kind === "arrow" && !newTool.isUnbound
        ? getBindTargets(getShownElements())
        : [];
    bindTarget.value = null;
    keepRatio.value = newTool.keepRatio;
    isBox.value = newTool.isBox;
    fromCenter.value = newTool.fromCenter;
    shapeKind.value = isShape(newTool.kind) ? newTool.kind : null;
    shapeColor.value = toShown(newTool.color, theme);
    if (newTool.kind !== "select") {
      setSelection([]);
    }
    setTool(newTool);
  };

  const onSelect = (
    start: { x: number; y: number },
    end: { x: number; y: number },
    isFinger: boolean,
    isSideButton: boolean,
  ) => {
    const slop = TAP_SLOP / position.value.scale;
    const isTap = Math.hypot(end.x - start.x, end.y - start.y) < slop;
    if (isTap) {
      const frame = getShownElements()
        .filter(isFrameLikeElement)
        .filter((element) => isOnFrameTitle(element, start.x, start.y, slop))
        .pop();
      if (frame) {
        renameFrame(frame);
        return;
      }
    }
    const before = selectedIds.current;
    const isAdding = tool.isAdding || isSideButton;
    const selected = select(getShownElements(), start, end, {
      zoom: position.value.scale,
      isFinger,
      selectedIds: before,
      isAdding,
    });
    // O04: a tap takes a group out whole; a double tap on the selected group
    // edits inside it
    const after = isAdding
      ? deselectGroups(
          getShownElements(),
          before,
          selected,
          editingGroupId.current,
        )
      : selected;
    if (isTap && !isAdding && after.size === 1) {
      const [id] = after;
      const last = lastTap.current;
      lastTap.current = { id, time: Date.now() };
      const element = before.has(id) ? editor.getElement(id) : null;
      const group = element && getGroupToEdit(element, editingGroupId.current);
      if (
        element &&
        last?.id === id &&
        Date.now() - last.time < DOUBLE_TAP_TIME
      ) {
        const text = getTextToEdit(element, editor.getElementsMap());
        if (group) {
          editingGroupId.current = group;
        } else if (getCroppable([element])) {
          // O10: a double tap on an image crops it
          startCrop(id);
          return;
        } else if (isOnLinePoint(element, start)) {
          // R05: on a point of a line or arrow, edits its points (on the
          // line itself it opens a label, X06)
          startLineEdit(id);
          return;
        } else if (text) {
          // X01: a double tap on a text or a labelled shape edits the text
          startEditText(text);
          return;
        } else if (canTakeLabel(element, getShownElements())) {
          // X06: and on a shape without one, types its label
          startLabel(element);
          return;
        }
      }
    }
    // T16: a tap on the embed already selected opens it in the browser
    const tapped = [...after];
    const embed =
      isTap && before.size === 1 && tapped.length === 1 && before.has(tapped[0])
        ? editor.getElement(tapped[0])
        : null;
    const link = embed && getOpenableLink(embed);
    if (link) {
      Linking.openURL(link).catch(reportError);
      return;
    }
    setSelection(after);
  };
  const selectOnRN = useStable(onSelect);
  const addShape = useStable(
    (kind: ShapeKind, x0: number, y0: number, x: number, y: number) => {
      const shape = withItemStyle(
        shapeToElement(
          kind,
          { x: x0, y: y0 },
          { x, y },
          {
            keepRatio: tool.keepRatio,
            fromCenter: tool.fromCenter,
            color: tool.color,
            background: tool.background,
            tapSlop: TAP_SLOP / position.value.scale,
          },
        ),
        tool.style,
        tool.width,
      );
      editor
        .add(
          shape,
          // (what it is drawn around goes in it, as on the website)
          isFrameLikeElement(shape)
            ? getAddedToFrame(shape, getShownElements())
            : [],
        )
        .catch(reportError);
      // drawn by now
      if (shapeDraft.value?.isDone) {
        shapeDraft.value = null;
      }
      afterDrawing(shape.id);
    },
  );
  /** SD06: places a component centred there, in one undo step; it stays
   * selected, unless the pen was writing (as on the website) */
  const addComponent = (
    component: SystemDesignComponent,
    at: { x: number; y: number },
  ) => {
    const ids = editor.getIds();
    addPlaced(
      placeComponent(
        component,
        at,
        editor.getElementsMap().get(ids[ids.length - 1]),
      ),
    );
  };

  /** M01: a Mermaid diagram, in the middle of the view */
  const addDiagram = ({
    elements,
    files,
  }: {
    elements: readonly ExcalidrawElement[];
    files: { id: string; file: StoredFile }[];
  }) => {
    const ids = editor.getIds();
    addPlaced({
      elements: placeOnTop(
        elements,
        getViewCenter(),
        editor.getElementsMap().get(ids[ids.length - 1]),
      ),
      files,
    });
  };

  /** New elements on top in one undo step, with the files they show */
  const addPlaced = async ({
    elements,
    files,
  }: {
    elements: readonly ExcalidrawElement[];
    files: { id: string; file: StoredFile }[];
  }) => {
    try {
      // (stored before anything shows them)
      for (const { id, file } of files) {
        await note.saveFile(id, file);
        images.current.set(id, decodeImage(file));
      }
      await editor.addAll(elements);
      if (tool.kind !== "pen") {
        changeTool({ ...tool, kind: "select" });
        setSelection(elements.map(({ id }) => id));
      }
    } catch (error) {
      reportError(error);
    }
  };

  /** SD06: a tap places it in the middle of the view, a repeat beside it */
  const placeAtCenter = (component: SystemDesignComponent) => {
    const { x, y, scale } = position.value;
    const view = `${x},${y},${scale}`;
    const count = repeats.current.view === view ? repeats.current.count : 0;
    repeats.current = { view, count: count + 1 };
    const shifted = offsetRepeat(
      { x: size.width / 2, y: size.height / 2 },
      count,
    );
    addComponent(component, {
      x: (shifted.x - x) / scale,
      y: (shifted.y - y) / scale,
    });
  };

  /** SD06: a component dragged out of its bar follows the pen, and is placed
   * where it is let go on the page */
  const dragComponent = (
    component: SystemDesignComponent,
    phase: DragPhase,
    x: number,
    y: number,
  ) => {
    const { x: left, y: top, scale } = position.value;
    const viewX = x - pageAt.current.x;
    const viewY = y - pageAt.current.y;
    const isOnPage =
      viewX >= 0 && viewY >= 0 && viewX < size.width && viewY < size.height;
    const at = { x: (viewX - left) / scale, y: (viewY - top) / scale };
    componentDrag.value =
      (phase === "start" || phase === "move") && isOnPage
        ? { picture: getComponentPicture(component, theme).picture, ...at }
        : null;
    if (phase === "drop" && isOnPage) {
      addComponent(component, at);
    }
  };

  // T14: a shape's button dragged out of the toolbar places it where it drops
  const dragShape = (
    kind: ShapeKind,
    phase: DragPhase,
    x: number,
    y: number,
  ) => {
    const { x: left, y: top, scale } = position.value;
    const viewX = x - pageAt.current.x;
    const viewY = y - pageAt.current.y;
    const isOnPage =
      viewX >= 0 && viewY >= 0 && viewX < size.width && viewY < size.height;
    const sceneX = (viewX - left) / scale;
    const sceneY = (viewY - top) / scale;
    if (phase === "drop" && isOnPage) {
      shapeDraft.value = null;
      addShape(kind, sceneX, sceneY, sceneX, sceneY);
    } else if ((phase === "start" || phase === "move") && isOnPage) {
      const half = getTapSize(kind) / 2;
      shapeDraft.value = {
        kind,
        x0: sceneX,
        y0: sceneY,
        x1: sceneX + half,
        y1: sceneY + half,
        keepRatio: true,
        fromCenter: true,
        color: tool.color,
        isDone: false,
      };
    } else {
      shapeDraft.value = null;
    }
  };

  const lassoOnRN = useStable((loop: number[], isSideButton: boolean) =>
    setSelection(
      lassoSelect(getShownElements(), loop, {
        zoom: position.value.scale,
        isFinger: false,
        selectedIds: selectedIds.current,
        isAdding: tool.isAdding || isSideButton,
      }),
    ),
  );

  // the menu of what is held, or of the page
  const openMenu = useStable((x: number, y: number, isFinger: boolean) => {
    if (isViewMode) {
      return;
    }
    const hit = getElementAt(
      getShownElements(),
      { x, y },
      {
        zoom: position.value.scale,
        isFinger,
        selectedIds: selectedIds.current,
      },
    );
    if (tool.kind !== "select") {
      changeTool({ ...tool, kind: "select" });
    }
    // (SD09: a finger only opens the menu of what is selected)
    if (isFinger && isPenOnly.value) {
      // nothing more
    } else if (!hit) {
      setSelection([]);
    } else if (!selectedIds.current.has(hit.id)) {
      setSelection([hit.id]);
    }
    const lockedIds = hit
      ? undefined
      : getLockedAt(
          getShownElements(),
          { x, y },
          {
            zoom: position.value.scale,
            isFinger,
          },
        );
    setMenuAt({ x, y, lockedIds });
  });

  const getSelected = () =>
    [...selectedIds.current].flatMap((id) => editor.getElement(id) ?? []);

  // X02-X05: of the selected texts and labels; null without
  const textStyle = hasSelection
    ? getTextStyle(getSelected(), editor.getElementsMap())
    : null;

  // S12
  const getShapeSwitch = () => {
    const types = getSwitchTypes(getSelected());
    return (
      types && {
        types,
        type: getSwitchedType(getSelected()),
        onSwitch: (type: SwitchType) =>
          editor
            .transform(
              switchShapes(
                getShownElements(),
                selectedIds.current,
                type,
                position.value.scale,
              ),
            )
            ?.catch(reportError),
      }
    );
  };

  const deleteSelected = () => {
    editor.delete([...selectedIds.current])?.catch(reportError);
    setSelection([]);
  };

  /** O05: locks or unlocks these, unlocked ones get selected */
  const lock = (ids: ReadonlySet<string>, locked: boolean) => {
    editor
      .transform(setLocked(getShownElements(), ids, locked))
      ?.catch(reportError);
    setSelection(locked ? [] : ids);
  };

  /** O07: copies of the selection, moved by dx, dy; they get selected */
  const duplicate = (dx?: number, dy?: number) => {
    const {
      added,
      changed,
      selectedIds: ids,
    } = duplicateSelected(
      getShownElements(),
      selectedIds.current,
      editingGroupId.current,
      dx,
      dy,
    );
    editor.addAll(added, changed).catch(reportError);
    setSelection(ids);
  };

  /** O08: the selection on the system clipboard, as the website copies */
  const copySelected = async () => {
    const copied = getCopied(getShownElements(), selectedIds.current);
    const files = new Map<string, StoredFile>();
    for (const fileId of getFileIds(copied)) {
      const file = await note.getFile(fileId);
      if (file) {
        files.set(fileId, file);
      }
    }
    await setClipboardText(toClipboardText(copied, files));
  };

  /** O08: what the clipboard holds, centred on a point of the page */
  const paste = async (at: { x: number; y: number }, isAsText = false) => {
    const pasted = parseClipboardText((await getClipboardText()) ?? "");
    if ("text" in pasted && !isAsText) {
      const charts = getChartChoices(pasted.text);
      if (charts.length) {
        setChoice({
          at,
          items: [
            ...charts.map(({ type, label, spreadsheet }) => ({
              label,
              onPress: () =>
                addPasted(placePasted(toChart(type, spreadsheet), at)).catch(
                  reportError,
                ),
            })),
            {
              label: "Paste as text",
              onPress: () => paste(at, true).catch(reportError),
            },
          ],
        });
        return;
      }
    }
    if ("text" in pasted) {
      const text = textToElement(pasted.text, at, tool.color);
      if (!text) {
        showHint("Nothing to paste");
        return;
      }
      await editor.add(text);
      setSelection([text.id]);
      return;
    }
    // (stored before anything shows them)
    for (const [fileId, file] of pasted.files) {
      await note.saveFile(fileId, file);
    }
    await addPasted(placePasted(pasted.elements, at));
  };

  /** O08: pasted elements on top, selected */
  const addPasted = async ({
    added,
    skipped,
  }: ReturnType<typeof placePasted>) => {
    if (skipped) {
      showHint(
        `${skipped} pasted ${
          skipped === 1 ? "item is" : "items are"
        } of a kind this app can't show, and ${
          skipped === 1 ? "was" : "were"
        } left out`,
      );
    }
    await editor.addAll(added, [], true);
    setSelection(added.filter(isSelectable).map(({ id }) => id));
  };

  /** X08: the knobs' action, for screen readers too */
  const getTipItems = (): MenuItem[] =>
    getTipEnds(getSelected(), editor.getElementsMap()).map(
      ({ startOrEnd }) => ({
        label:
          startOrEnd === "end"
            ? "Text at the arrow's tip"
            : "Text at the arrow's start",
        onPress: () => startTipText(startOrEnd),
      }),
    );
  /** O09: the frame commands for the selection */
  /** X06: bind, unbind or wrap the selected texts */
  const getLabelItems = (): MenuItem[] => {
    const elements = getShownElements();
    const selected = getSelected();
    const toBind = getTextToBind(selected, elements);
    const toWrap = getTextsToWrap(selected, elements);
    const save = ({ added, changed }: LabelChange) =>
      (added.length
        ? editor.addAll(added, changed)
        : editor.transform(changed)
      )?.catch(reportError);
    return [
      ...(toBind
        ? [
            {
              label: "Bind text to the container",
              onPress: () =>
                save(
                  bindText(
                    getShownElements(),
                    toBind.text.id,
                    toBind.container.id,
                  ),
                ),
            },
          ]
        : []),
      ...(hasLabel(selected, elements)
        ? [
            {
              label: "Unbind text",
              onPress: () =>
                save(unbindText(getShownElements(), selectedIds.current)),
            },
          ]
        : []),
      // X07: a text given a width grows with what is typed again
      ...(getFixedWidthTexts(selected).length
        ? [
            {
              label: "Enable text auto-resizing",
              onPress: () =>
                editor
                  .transform(
                    resetTextWidth(getShownElements(), selectedIds.current),
                  )
                  ?.catch(reportError),
            },
          ]
        : []),
      ...(toWrap.length
        ? [
            {
              label: "Wrap text in a container",
              onPress: () =>
                save(
                  wrapInContainers(
                    getShownElements(),
                    toWrap.map(({ id }) => id),
                  ),
                ),
            },
          ]
        : []),
    ];
  };

  const getFrameItems = (): MenuItem[] => {
    const elements = getShownElements();
    const ids = selectedIds.current;
    const frame = getSelectedFrame(elements, ids);
    const unwrapped = getFrameToUnwrap(elements, ids);
    return [
      ...(frame
        ? [
            {
              label: "Select all in frame",
              onPress: () =>
                setSelection(getFrameContents(getShownElements(), frame)),
            },
            {
              label: "Remove all from frame",
              onPress: () =>
                editor
                  .transform(removeAllFromFrame(getShownElements(), frame))
                  ?.catch(reportError),
            },
          ]
        : []),
      ...(unwrapped
        ? [
            {
              label: "Remove frame",
              onPress: () => {
                const children = getFrameContents(
                  getShownElements(),
                  unwrapped,
                );
                editor.delete([unwrapped.id])?.catch(reportError);
                setSelection(children);
              },
            },
          ]
        : canWrapInFrame(elements, ids)
        ? [
            {
              label: "Wrap in frame",
              onPress: () => {
                const { frame: added, changed } = wrapInFrame(
                  getShownElements(),
                  selectedIds.current,
                  editingGroupId.current,
                );
                editor.addAll([added], changed).catch(reportError);
                setSelection([added.id]);
              },
            },
          ]
        : []),
    ];
  };

  /** O10: the selected image's handles crop it until another selection */
  const startCrop = (id: string) => {
    croppingId.current = id;
    setIsCropping(true);
    setSelection([id]);
  };

  /** O10: crop commands for a selected image */
  const getCropItems = (): MenuItem[] => {
    const image = getCroppable(getSelected());
    return image
      ? [
          { label: "Crop", onPress: () => startCrop(image.id) },
          ...(image.crop
            ? [
                {
                  label: "Reset crop",
                  onPress: () =>
                    editor
                      .transform([resetCrop(image, editor.getElementsMap())])
                      ?.catch(reportError),
                },
              ]
            : []),
        ]
      : [];
  };

  /** O11: a wedge's side dragged to a point */
  /** R05: whether a page point is on one of the line's points (or an
   * elbow arrow's ends), within their knobs' reach */
  const isOnLinePoint = (
    element: NonDeletedExcalidrawElement,
    at: { x: number; y: number },
  ) => {
    const line = getEditableLine([element]);
    return (
      !!line &&
      getLineKnobAt(
        getLineKnobs(line, editor.getElementsMap()),
        at.x,
        at.y,
        position.value.scale,
      )?.kind === "point"
    );
  };

  /** R05: starts editing the points of a line or arrow */
  const startLineEdit = (id: string) => {
    lineEditId.current = id;
    setIsEditingLine(true);
    setSelection([id]);
  };

  /** R05, R06: a point moved, a point added at a segment's middle (or where
   * it was dragged), or an elbow arrow's segment moved */
  const finishLineDrag = useStable(
    (
      kind: LineDrag["kind"],
      index: number,
      isMoved: boolean,
      x: number,
      y: number,
    ) => {
      const id = lineEditId.current;
      const knobs = lineKnobs.value;
      if (!id || !knobs || (!isMoved && (kind === "point" || knobs.isElbow))) {
        return;
      }
      const elements = getShownElements();
      const at = isMoved
        ? { x, y }
        : { x: knobs.mids[2 * index - 2], y: knobs.mids[2 * index - 1] };
      editor
        .transform(
          kind === "point"
            ? movePoint(elements, id, index, at, position.value.scale)
            : knobs.isElbow
            ? moveSegment(elements, id, index, at)
            : addPoint(elements, id, index, at),
        )
        ?.catch(reportError);
    },
  );

  /** R05: a held point deleted */
  const deleteLinePoint = useStable((index: number) => {
    const id = lineEditId.current;
    if (id) {
      editor
        .transform(deletePoint(getShownElements(), id, index))
        ?.catch(reportError);
    }
  });

  /** R05: the point editing command of a selected line or arrow */
  const getLineItems = (): MenuItem[] => {
    const line = getEditableLine(getSelected());
    return line && !isEditingLine
      ? [{ label: "Edit points", onPress: () => startLineEdit(line.id) }]
      : [];
  };

  /** R07: a linked shape added in that direction, or where it was dragged */
  const finishFlow = useStable(
    (direction: FlowDirection, isMoved: boolean, x: number, y: number) => {
      const node = getFlowNode(getSelected());
      if (!node) {
        return;
      }
      const { added, changed, nodeId } = addFlowNode(
        getShownElements(),
        node,
        direction,
        position.value.scale,
        isMoved ? { x, y } : undefined,
      );
      editor
        .addAll(added, changed, true)
        .then(() => setSelection([nodeId]))
        .catch(reportError);
    },
  );

  const finishArc = useStable((side: ArcDrag["side"], x: number, y: number) => {
    const ellipse = getSelectedEllipse(getSelected());
    if (ellipse && isSlice(ellipse)) {
      editor
        .transform(dragArcSide(getShownElements(), ellipse, side, { x, y }))
        ?.catch(reportError);
    }
  });

  /** O11: the pie slice commands of a selected ellipse */
  const getSliceItems = (): MenuItem[] => {
    const ellipse = getSelectedEllipse(getSelected());
    if (!ellipse) {
      return [];
    }
    return isSlice(ellipse)
      ? [
          {
            label: "Whole ellipse",
            onPress: () =>
              editor
                .transform(setArc(getShownElements(), ellipse, null))
                ?.catch(reportError),
          },
        ]
      : [
          {
            label: "Pie slice",
            onPress: () =>
              editor
                .transform(toPieSlice(getShownElements(), ellipse))
                ?.catch(reportError),
          },
        ];
  };

  const selectedLink = hasSelection
    ? getSelected().find(({ link }) => link)
    : undefined;
  const copiedText = hasSelection
    ? getCopiedText(getSelected(), editor.getElementsMap())
    : "";
  const menuItems: MenuItem[] = hasSelection
    ? [
        ...(menuAt ? [...getSliceItems(), ...getLineItems()] : []),
        ...(menuAt ? getCropItems() : []),
        ...(menuAt ? getFrameItems() : []),
        ...(menuAt ? getLabelItems() : []),
        ...(menuAt ? getTipItems() : []),
        { label: "Copy", onPress: () => copySelected().catch(reportError) },
        {
          label: "Cut",
          onPress: () => copySelected().then(deleteSelected).catch(reportError),
        },
        { label: "Delete", onPress: deleteSelected },
        { label: "Duplicate", onPress: () => duplicate() },
        { label: "Lock", onPress: () => lock(selectedIds.current, true) },
        // L01, L02
        { label: "Link", onPress: askForElementLink },
        ...(selectedLink
          ? [{ label: "Open link", onPress: () => openLink(selectedLink.id) }]
          : []),
        ...(selectedIds.current.size === 1
          ? [
              {
                label: "Copy link to element",
                onPress: () =>
                  setClipboardText(
                    toElementLink([...selectedIds.current][0]),
                  ).catch(reportError),
              },
            ]
          : []),
        // X10 (Android shows that it was copied)
        ...(copiedText
          ? [
              {
                label: "Copy text",
                onPress: () => setClipboardText(copiedText).catch(reportError),
              },
            ]
          : []),
        // S11
        {
          label: "Copy styles",
          onPress: () => copyStyles(getSelected()[0], getShownElements()),
        },
        ...(hasCopiedStyles()
          ? [
              {
                label: "Paste styles",
                onPress: () =>
                  editor
                    .transform(
                      pasteStyles(selectedIds.current, getShownElements()),
                    )
                    ?.catch(reportError),
              },
            ]
          : []),
      ]
    : menuAt?.lockedIds?.size
    ? [{ label: "Unlock", onPress: () => lock(menuAt.lockedIds!, false) }]
    : [
        ...(menuAt && getShownElements().some(({ locked }) => locked)
          ? [
              {
                label: "Unlock all",
                onPress: () =>
                  lock(
                    new Set(
                      getShownElements()
                        .filter(({ locked }) => locked)
                        .map(({ id }) => id),
                    ),
                    false,
                  ),
              },
            ]
          : []),
        ...(menuAt
          ? [
              {
                label: "Paste here",
                onPress: () => paste(menuAt).catch(reportError),
              },
            ]
          : []),
        {
          label: "Select all",
          onPress: () =>
            setSelection(
              getShownElements()
                .filter(isSelectable)
                .map(({ id }) => id),
            ),
        },
      ];

  const mainMenuItems: MainMenuItem[] = [
    {
      // E01-E04: open, save, export and share in a sheet
      label: "File: open, save, export",
      onPress: () => {
        finishLine();
        finishText();
        setIsFileOpen(true);
      },
    },
    // E05: copied in another app (O08's "Paste here" pastes elements)
    { label: "Paste a picture", onPress: pastePicture },
    ...(libraryStore
      ? [{ label: "Library", onPress: () => setIsLibraryOpen(true) }]
      : []),
    {
      label: "System design mode",
      isOn: settings.isSystemDesign,
      onPress: () =>
        changeSettings({ isSystemDesign: !settings.isSystemDesign }),
    },
    {
      label: "Grid",
      isOn: settings.isGrid,
      onPress: () => changeSettings({ isGrid: !settings.isGrid }),
    },
    {
      label: "Snap to objects",
      isOn: settings.isSnapping,
      onPress: () => changeSettings({ isSnapping: !settings.isSnapping }),
    },
    {
      label: "Tool hints",
      isOn: settings.hasToolHints,
      onPress: () => changeSettings({ hasToolHints: !settings.hasToolHints }),
    },
    {
      label: "Minimap",
      isOn: settings.hasMinimap,
      onPress: () => changeSettings({ hasMinimap: !settings.hasMinimap }),
    },
    { label: "Stats", isOn: isStats, onPress: () => setIsStats(!isStats) },
    { label: "Search", onPress: () => setIsSearching(true) },
    { label: "Command palette", onPress: () => setIsPalette(true) },
    { label: "Gestures and keys", onPress: () => setIsHelp(true) },
    { label: "Mermaid to diagram", onPress: () => setIsMermaid(true) },
    { label: "About", onPress: () => setIsAbout(true) },
    { label: "Zen mode", onPress: () => setIsZen(true) },
    ...(settings.isSystemDesign
      ? [
          {
            label: "Reset bars",
            onPress: () => changeSettings({ componentBarEdge: "top" }),
          },
        ]
      : []),
    {
      label: "Clear canvas",
      onPress: () =>
        Alert.alert(
          "Clear the canvas?",
          "Everything on it is deleted. Undo brings it back.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Clear",
              style: "destructive",
              onPress: () => {
                finishLine();
                finishText();
                setSelection([]);
                editor
                  .delete(getShownElements().map(({ id }) => id))
                  ?.catch(reportError);
              },
            },
          ],
        ),
    },
    {
      label: "View mode",
      onPress: () => {
        finishLine();
        finishText();
        setSelection([]);
        setIsViewMode(true);
      },
    },
  ];

  /** L05: what the palette lists; only what doesn't change the drawing in
   * view mode */
  const getCommands = (): Command[] =>
    [
      ...(isViewMode
        ? []
        : [
            ...TOOL_NAMES.map(([kind, label]) => ({
              label,
              onPress: () => changeTool({ ...tool, kind }),
            })),
            { label: "Undo", onPress: () => editor.undo() },
            { label: "Redo", onPress: () => editor.redo() },
            ...(hasSelection
              ? [{ label: "Delete", onPress: deleteSelected }]
              : []),
            ...menuItems.filter(({ label }) => label !== "Delete"),
            { label: "Photo", onPress: () => addPicture("photos") },
            { label: "Camera", onPress: () => addPicture("camera") },
            { label: "Web embed", onPress: askForLink },
          ]),
      { label: "Zoom in", onPress: () => zoom(1) },
      { label: "Zoom out", onPress: () => zoom(-1) },
      { label: hasSelection ? "Fit selection" : "Fit all", onPress: fit },
      ...mainMenuItems.filter(
        ({ label }) =>
          !isViewMode ||
          !["Clear canvas", "View mode", "Paste a picture", "Library"].includes(
            label,
          ),
      ),
      ...(isViewMode
        ? [{ label: "Exit view mode", onPress: () => setIsViewMode(false) }]
        : []),
    ].filter(
      // (once each)
      (command, i, all) =>
        all.findIndex(({ label }) => label === command.label) === i,
    );

  /** ids of the elements that the selection shows while they're moved */
  const hidden = useRef<string[]>([]);

  // the selection draws them while they move, the arrows bound to them
  // aren't shown until they're moved
  const hideMoved = useStable(() => {
    const elements = getShownElements();
    hidden.current = moveSelected(elements, selectedIds.current, 1, 0).map(
      ({ id }) => id,
    );
    snapTargets.value = settings.isSnapping
      ? getSnapTargets(
          elements,
          getSelected(),
          new Set([...hidden.current, ...selectedIds.current]),
          editor.getElementsMap(),
          { ...position.value, ...size },
        )
      : null;
    const items = hidden.current.flatMap((id) => {
      const old = shown.current.get(id);
      shown.current.delete(id);
      return old ? [old.item] : [];
    });
    cache.remove(items);
  });

  const finishMove = useStable(
    (
      handle: SelectionMove["handle"],
      start: { x: number; y: number },
      point: { x: number; y: number },
      frame: SelectionBox,
      isSideButton: boolean,
      isCanceled: boolean,
    ) => {
      const isTap =
        isCanceled ||
        Math.hypot(point.x - start.x, point.y - start.y) *
          position.value.scale <
          TAP_SLOP;
      const elements = getShownElements();
      const ids = selectedIds.current;
      if (isTap) {
        update(hidden.current);
      } else if (
        croppingId.current &&
        handle !== "move" &&
        handle !== "rotation"
      ) {
        // O10: the handles crop the image
        const image = getCroppable(getSelected());
        const picture = image?.fileId && images.current.get(image.fileId);
        if (image && picture) {
          editor
            .transform([
              cropImage(
                image,
                editor.getElementsMap(),
                handle,
                { width: picture.width(), height: picture.height() },
                point,
                tool.keepRatio,
              ),
            ])
            ?.catch(reportError);
        } else {
          update(hidden.current);
        }
      } else if (handle === "move" && isSideButton) {
        // O07: dragged with the side button, a copy goes there instead
        update(hidden.current);
        duplicate(point.x - start.x, point.y - start.y);
      } else {
        editor
          .transform(
            handle === "move"
              ? moveSelected(
                  elements,
                  ids,
                  point.x - start.x,
                  point.y - start.y,
                )
              : transformSelected(
                  elements,
                  ids,
                  handle,
                  point,
                  {
                    x: (frame[0] + frame[2]) / 2,
                    y: (frame[1] + frame[3]) / 2,
                  },
                  { keepRatio: tool.keepRatio, fromCenter: tool.fromCenter },
                ),
          )
          ?.catch(reportError);
      }
      selectionMove.value = null;
      snapLines.value = [];
      // a tap in the selection selects what is there
      if (isTap && !isCanceled && handle === "move") {
        onSelect(start, start, false, isSideButton);
      }
    },
  );

  // a few at a time, so that writing is possible meanwhile
  useEffect(() => {
    const ids = editor.getIds();
    let timer: ReturnType<typeof setTimeout>;
    const showNext = () => {
      update(ids.splice(0, 20));
      if (ids.length) {
        timer = setTimeout(showNext, 0);
      }
    };
    showNext();
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generation = useRef(0);

  const clearGenerated = () => {
    generation.current++;
    cache.remove(generated.current);
    generated.current = [];
  };

  const generate = () => {
    clearGenerated();
    const current = generation.current;
    const newStrokes = generateStrokes();
    const showNext = () => {
      if (current !== generation.current || !newStrokes.length) {
        return;
      }
      const added = newStrokes
        .splice(0, 20)
        .map((points) =>
          toPageItem(
            strokeToElement(points, false) as NonDeletedExcalidrawElement,
            new Map(),
            new Map(),
            theme,
          ),
        );
      generated.current.push(...added);
      show(added);
      setTimeout(showNext, 0);
    };
    showNext();
  };

  const onStroke = ({ id, points, erase }: PenStroke) => {
    if (erase) {
      editor.erase(points);
      return;
    }
    received.current.strokes++;
    received.current.points += points.length / 3;
    // a sketch that looks like no shape stays a stroke
    const shape =
      tool.kind === "autoshape"
        ? sketchToShape(
            points,
            tool.color,
            getShownElements(),
            position.value.scale,
          )
        : null;
    // the pen's copy stays until the stroke is saved
    editor
      .add(
        shape?.element ?? strokeToElement(points, tool.hasPressure, tool),
        shape?.changed,
      )
      .then(() => penRef.current?.release(id))
      .catch(reportError);
    if (shape) {
      afterDrawing(shape.element.id);
    }
  };

  // Worklets catch their own errors: release builds would close the app.
  const onViewChange = useEvent<PagePosition>(
    ({ x, y, scale, isMoving }) => {
      "worklet";
      try {
        position.value = { x, y, scale, isMoving };
        const band = Math.floor(-y / scale / BAND_HEIGHT);
        if (!isMoving || band !== topBand.value) {
          topBand.value = band;
          scheduleOnRN(onPosition, { x, y, scale, isMoving });
        }
      } catch (error) {
        scheduleOnRN(reportError, describeError("onViewChange", error));
      }
    },
    ["onViewChange"],
  );

  // the box follows the pen on this thread; JavaScript selects once it lifts
  const onPoint = useEvent<PenPoint>(
    ({ phase, x, y, isFinger, isSideButton }) => {
      "worklet";
      try {
        if (isEyedropping.value) {
          if (phase === "up" || phase === "tap") {
            eyedropAt.value = null;
            scheduleOnRN(pickColorAt, x, y, isFinger);
          } else {
            eyedropAt.value = { x, y };
          }
          return;
        }
        if (isLaser.value) {
          if ((phase === "down" || phase === "move") && !isFinger) {
            laserTrail.value = addLaserPoint(
              laserTrail.value,
              x,
              y,
              Date.now(),
              phase === "down",
            );
          }
          return;
        }
        if (phase === "tap") {
          const linked = getBadgeAt(
            linkBadges.value,
            x,
            y,
            position.value.scale,
          );
          if (linked) {
            scheduleOnRN(openLink, linked);
            return;
          }
        }
        if (isTapTool.value && phase !== "longpress") {
          const down = tapDown.value;
          if (phase === "down") {
            tapDown.value = { x, y };
          } else if (phase === "move") {
            return;
          } else if (
            phase === "tap" ||
            (phase === "up" &&
              down &&
              Math.hypot(x - down.x, y - down.y) * position.value.scale <
                TAP_SLOP)
          ) {
            // (where the pen came down: what was aimed at)
            const at = phase === "tap" || !down ? { x, y } : down;
            scheduleOnRN(onTap, at.x, at.y);
          }
          if (phase !== "down") {
            tapDown.value = null;
          }
          return;
        }
        const linear = lineKind.value;
        if (linear && phase !== "longpress") {
          if (phase !== "tap" && !isFinger) {
            const old = lineDraft.value;
            const { draft, end } = lineStep(
              old,
              phase,
              snapToGrid(x, gridSize.value),
              snapToGrid(y, gridSize.value),
              TAP_SLOP / position.value.scale,
              shapeColor.value,
              linear === "line",
            );
            lineDraft.value = draft;
            const tip = draft?.pen;
            bindTarget.value =
              linear === "arrow" && tip && !draft.isDone
                ? getBindTargetAt(
                    bindTargets.value,
                    tip[0],
                    tip[1],
                    getBindDistance(position.value.scale),
                  )
                : null;
            const isOpen = !!draft?.isMulti && !draft.isDone;
            if (isOpen !== (!!old?.isMulti && !old.isDone)) {
              scheduleOnRN(setIsLineOpen, isOpen);
            }
            if (end) {
              scheduleOnRN(addLine, end);
            }
          }
          return;
        }
        const kind = shapeKind.value;
        if (kind && phase !== "longpress") {
          const draft = shapeDraft.value;
          // (where the grid is on, corners go on it)
          const gx = snapToGrid(x, gridSize.value);
          const gy = snapToGrid(y, gridSize.value);
          if (phase === "down" && !isFinger) {
            shapeDraft.value = {
              kind,
              x0: gx,
              y0: gy,
              x1: gx,
              y1: gy,
              // (a sticky note is square, as on the website)
              keepRatio: kind === "stickynote" || keepRatio.value,
              fromCenter: fromCenter.value,
              color: shapeColor.value,
              isDone: false,
            };
          } else if (draft && !draft.isDone && phase === "move") {
            shapeDraft.value = { ...draft, x1: gx, y1: gy };
          } else if (draft && !draft.isDone && phase === "up") {
            shapeDraft.value = { ...draft, x1: gx, y1: gy, isDone: true };
            scheduleOnRN(addShape, kind, draft.x0, draft.y0, gx, gy);
          } else if (phase === "cancel") {
            shapeDraft.value = null;
          }
          return;
        }
        // O11: a wedge's side knob, dragged around its ellipse
        const arc = arcDrag.value;
        const side =
          phase === "down" && !isFinger
            ? getArcHandleAt(arcHandles.value, x, y, position.value.scale)
            : null;
        if (side) {
          arcDrag.value = { side, x, y };
          return;
        }
        if (arc && phase !== "tap" && phase !== "longpress") {
          if (phase === "move") {
            arcDrag.value = { ...arc, x, y };
          } else {
            arcDrag.value = null;
            if (phase === "up") {
              scheduleOnRN(finishArc, arc.side, x, y);
            }
          }
          return;
        }
        // R05, R06: a line's point dragged or held (deleted), a segment's
        // middle tapped (a point added) or dragged
        const lineAt =
          phase === "down" || phase === "longpress"
            ? getLineKnobAt(lineKnobs.value, x, y, position.value.scale)
            : null;
        const held = lineDrag.value;
        if (phase === "longpress" && held && lineAt?.kind === "point") {
          // (the lift that follows does nothing)
          lineDrag.value = { ...held, index: -1 };
          scheduleOnRN(deleteLinePoint, lineAt.index);
          return;
        }
        if (lineAt && phase === "down" && !isFinger) {
          lineDrag.value = { ...lineAt, x, y, isMoved: false };
          return;
        }
        if (held && phase !== "tap" && phase !== "longpress") {
          if (phase === "move") {
            lineDrag.value = {
              ...held,
              x,
              y,
              isMoved:
                held.isMoved ||
                Math.hypot(x - held.x, y - held.y) >
                  TAP_SLOP / position.value.scale,
            };
          } else {
            lineDrag.value = null;
            if (phase === "up" && held.index >= 0) {
              scheduleOnRN(
                finishLineDrag,
                held.kind,
                held.index,
                held.isMoved,
                x,
                y,
              );
            }
          }
          return;
        }
        // R07: a "+" knob tapped, or dragged to where the new shape goes
        const flow = flowDrag.value;
        const direction =
          phase === "down" && !isFinger
            ? getFlowKnobAt(flowBox.value, x, y, position.value.scale)
            : null;
        if (direction) {
          flowDrag.value = { direction, x, y, isMoved: false };
          return;
        }
        if (flow && phase !== "tap" && phase !== "longpress") {
          if (phase === "move") {
            flowDrag.value = {
              ...flow,
              x,
              y,
              isMoved:
                flow.isMoved ||
                Math.hypot(x - flow.x, y - flow.y) >
                  TAP_SLOP / position.value.scale,
            };
          } else {
            flowDrag.value = null;
            if (phase === "up") {
              scheduleOnRN(finishFlow, flow.direction, flow.isMoved, x, y);
            }
          }
          return;
        }
        // X08: a tap on the selected arrow's "+T" knob types a text at its end
        const tip =
          (phase === "down" || phase === "tap") && !selectionMove.value
            ? getTipKnobAt(tipEnds.value, x, y, position.value.scale)
            : null;
        if (tip && !(isFinger && isPenOnly.value)) {
          selectionDrag.value = null;
          scheduleOnRN(startTipText, tip);
          return;
        }
        const drag = selectionDrag.value;
        const move = selectionMove.value;
        const { scale } = position.value;
        const boxes = selectionBoxes.value;
        const frame = getFrame(boxes);
        const handle =
          phase === "down" && frame
            ? getHandleAt(
                getHandles(frame, scale, boxes.length > 1),
                x,
                y,
                scale,
              )
            : null;
        if (
          phase === "down" &&
          !move &&
          frame &&
          (handle || isInBoxes(boxes, x, y, 12 / scale))
        ) {
          selectionMove.value = {
            handle: handle ?? "move",
            start: { x, y },
            point: { x, y },
            frame,
            keepRatio: keepRatio.value,
            fromCenter: fromCenter.value,
            pictures: selectionPictures.value,
          };
          scheduleOnRN(hideMoved);
        } else if (phase === "down") {
          selectionDrag.value = {
            x0: x,
            y0: y,
            x1: x,
            y1: y,
            loop: isBox.value ? null : [x, y],
          };
        } else if (move && phase !== "tap") {
          const snapped =
            phase === "cancel"
              ? null
              : snapMove(
                  move.handle,
                  move.start,
                  move.frame,
                  x,
                  y,
                  gridSize.value,
                  snapTargets.value,
                  scale,
                );
          const point = snapped ? snapped.point : move.start;
          snapLines.value = snapped && phase === "move" ? snapped.lines : [];
          selectionMove.value = { ...move, point };
          if (phase !== "move") {
            // it goes once JavaScript has changed them
            scheduleOnRN(
              finishMove,
              move.handle,
              move.start,
              point,
              move.frame,
              isSideButton,
              phase === "cancel",
            );
          }
        } else if (phase === "move" && drag) {
          selectionDrag.value = {
            ...drag,
            x1: x,
            y1: y,
            loop: drag.loop && [...drag.loop, x, y],
          };
        } else if (phase === "up" && drag?.loop) {
          selectionDrag.value = null;
          scheduleOnRN(lassoOnRN, [...drag.loop, x, y], isSideButton);
        } else if (phase === "up" && drag) {
          selectionDrag.value = null;
          scheduleOnRN(
            selectOnRN,
            { x: drag.x0, y: drag.y0 },
            { x, y },
            false,
            isSideButton,
          );
        } else if (phase === "longpress") {
          selectionDrag.value = null;
          scheduleOnRN(openMenu, x, y, isFinger);
        } else if (phase === "tap" && !(isFinger && isPenOnly.value)) {
          scheduleOnRN(selectOnRN, { x, y }, { x, y }, isFinger, false);
        } else {
          selectionDrag.value = null;
        }
      } catch (error) {
        scheduleOnRN(reportError, describeError("onPoint", error));
      }
    },
    ["onPoint", "onPointMove"],
  );

  const picture = useDerivedValue(() =>
    createPicture((canvas) => {
      // each on its own, so that the error says which, and the rest is drawn
      try {
        drawPage(canvas, layers.value, position.value, {
          height: size.height,
          page,
          colors,
        });
      } catch (error) {
        scheduleOnRN(reportError, describeError("drawPage", error));
      }
      try {
        drawDraft(canvas, shapeDraft.value);
        drawBindTarget(canvas, bindTarget.value, position.value.scale);
        drawLineDraft(canvas, lineDraft.value, position.value.scale);
        drawLaser(
          canvas,
          laserTrail.value,
          laserNow.value,
          position.value.scale,
        );
        const dragged = componentDrag.value;
        if (dragged) {
          canvas.save();
          canvas.translate(dragged.x, dragged.y);
          canvas.drawPicture(dragged.picture);
          canvas.restore();
        }
      } catch (error) {
        scheduleOnRN(reportError, describeError("drawDraft", error));
      }
      try {
        drawSelection(
          canvas,
          selectionBoxes.value,
          selectionDrag.value,
          position.value.scale,
          selectionMove.value,
        );
        drawSnapLines(canvas, snapLines.value, position.value.scale);
        drawLineKnobs(
          canvas,
          selectionMove.value ? null : lineKnobs.value,
          lineDrag.value,
          position.value.scale,
        );
        drawFlowKnobs(
          canvas,
          selectionMove.value ? null : flowBox.value,
          flowDrag.value,
          position.value.scale,
        );
        drawBadges(canvas, linkBadges.value, position.value.scale);
        drawTipKnobs(
          canvas,
          selectionMove.value ? [] : tipEnds.value,
          position.value.scale,
        );
        drawArcHandles(
          canvas,
          selectionMove.value ? null : arcHandles.value,
          arcDrag.value,
          position.value.scale,
        );
      } catch (error) {
        scheduleOnRN(reportError, describeError("drawSelection", error));
      }
    }),
  );

  const loupe = useDerivedValue(() =>
    createPicture((canvas) =>
      drawLoupe(canvas, eyedropAt.value, layers.value, position.value, {
        height: size.height,
        page,
        colors,
      }),
    ),
  );

  const warning = WARNINGS[editor.status];
  const unknown = editor.unknownCount;

  return (
    <ThemeContext.Provider value={theme}>
      <View style={[styles.fill, { backgroundColor: ui.bar }]}>
        <StatusBar
          barStyle={theme === THEME.DARK ? "light-content" : "dark-content"}
        />
        <View
          ref={pageRef}
          style={styles.page}
          onLayout={({ nativeEvent: { layout } }) => {
            setSize({ width: layout.width, height: layout.height });
            pageRef.current?.measure((_x, _y, _width, _height, left, top) => {
              pageAt.current = { x: left, y: top };
            });
          }}
        >
          <Canvas style={StyleSheet.absoluteFill} android={{ opaque: true }}>
            <Picture picture={picture} />
          </Canvas>
          <AnimatedPenView
            ref={penRef}
            style={StyleSheet.absoluteFill}
            brushWidth={getBrushWidth(tool.width, tool.hasPressure)}
            pressurePen={tool.hasPressure}
            inkColor={toAndroidColor(toShown(tool.color, theme))}
            eraser={tool.kind === "eraser"}
            mode={
              eyedropper
                ? "point"
                : isViewMode
                ? "pan"
                : tool.kind === "select" ||
                  tool.kind === "line" ||
                  tool.kind === "arrow" ||
                  tool.kind === "text" ||
                  tool.kind === "fill" ||
                  tool.kind === "laser" ||
                  isShape(tool.kind)
                ? "point"
                : tool.kind === "hand"
                ? "pan"
                : "ink"
            }
            fingerDraws={tool.fingerDraws}
            eraserWidth={ERASER_WIDTH}
            pageLeft={page.left}
            pageTop={page.top}
            pageWidth={page.right - page.left}
            pageHeight={page.bottom - page.top}
            minScale={minScale}
            onStroke={({ nativeEvent }) => onStroke(nativeEvent)}
            onPenChange={({ nativeEvent }) => setPenDown(nativeEvent.isDown)}
            onViewChange={onViewChange}
            onPoint={onPoint}
            onPointMove={onPoint}
            onFingerTap={({ nativeEvent: { fingers } }) =>
              isViewMode ? null : fingers === 2 ? editor.undo() : editor.redo()
            }
          />
          {eyedropper && (
            <>
              <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
                <Picture picture={loupe} />
              </Canvas>
              <EyedropperBar />
            </>
          )}
          {(isZen || isViewMode) && (
            <View style={styles.exit}>
              <Button
                label={
                  isZen && !isViewMode ? "Exit zen mode" : "Exit view mode"
                }
                onPress={() =>
                  isViewMode ? setIsViewMode(false) : setIsZen(false)
                }
              />
            </View>
          )}
          {!isZen && (
            <ZoomBar
              position={position}
              hasSelection={hasSelection}
              onZoom={zoom}
              onReset={() => showPosition(zoomAround(position.value, size, 1))}
              onFit={fit}
            />
          )}
          {isEmpty && !unknown && !isZen && !typing && (
            <View style={styles.welcome}>
              <Text style={[styles.welcomeText, { color: ui.muted }]}>
                Write with the pen, move with two fingers
              </Text>
              <Text style={[styles.welcomeHint, { color: ui.muted }]}>
                Two-finger tap undoes, three-finger tap redoes. Long press for
                more. The Menu has the settings
              </Text>
            </View>
          )}
          {!isContentVisible && (
            <View style={styles.backToContent}>
              <Button label="Scroll back to content" onPress={fit} />
            </View>
          )}
          {typing && (
            <TextField
              at={typing}
              position={position}
              color={toShown(
                (typing.text ?? typing.labelFor ?? typing.tip?.arrow)
                  ?.strokeColor ?? tool.color,
                theme,
              )}
              name={
                typing.frame
                  ? getFrameLikeTitle(typing.frame)
                  : typing.linkFor && typed.current
              }
              isLink={typing.isLink || !!typing.linkFor}
              edit={
                typing.text
                  ? {
                      text: typing.text.originalText,
                      fontSize: typing.text.fontSize,
                      lineHeight: typing.text.lineHeight,
                      textAlign: typing.text.textAlign,
                      width: typing.width,
                    }
                  : (typing.labelFor || typing.tip) && {
                      text: "",
                      fontSize: DEFAULT_FONT_SIZE,
                      lineHeight: getLineHeight(DEFAULT_FONT_FAMILY),
                      textAlign: typing.tip?.textAlign ?? "center",
                      width: typing.width,
                    }
              }
              onChangeText={(text) => (typed.current = text)}
              onDone={() => finishText(true)}
            />
          )}
          {isCropping && (
            <View style={styles.done}>
              <Button
                label="Done cropping"
                onPress={() => {
                  croppingId.current = null;
                  setIsCropping(false);
                  setSelection(selectedIds.current);
                }}
              />
            </View>
          )}
          {isEditingLine && (
            <View style={styles.done}>
              <Button
                label="Done editing points"
                onPress={() => {
                  lineEditId.current = null;
                  setIsEditingLine(false);
                  setSelection(selectedIds.current);
                }}
              />
            </View>
          )}
          {isLineOpen && (
            <View style={styles.done}>
              <Button label="Done" onPress={() => finishLine(true)} />
            </View>
          )}
          {hasSelection && !isZen && (
            <SelectionBar
              boxes={selectionBoxes}
              position={position}
              move={selectionMove}
              view={size}
              onDelete={deleteSelected}
              onArrange={() => setIsArranging(true)}
              shapeSwitch={getShapeSwitch()}
              hasPressure={getPressure(getSelected())}
              onPressure={(hasPressure) =>
                editor
                  .transform(setPressure(getSelected(), hasPressure))
                  ?.catch(reportError)
              }
              colors={{
                strokeColor: getColor(getSelected(), "strokeColor"),
                backgroundColor: getColor(getSelected(), "backgroundColor"),
              }}
              getStyle={(property) => getProperty(getSelected(), property)}
              onStyle={(property, value) =>
                editor
                  .transform(
                    setProperty(
                      getSelected(),
                      property,
                      value,
                      editor.getElementsMap(),
                    ),
                  )
                  ?.catch(reportError)
              }
              onColor={(key, color) =>
                editor
                  .transform(
                    setColor(
                      getSelected(),
                      key,
                      color,
                      editor.getElementsMap(),
                    ),
                  )
                  ?.catch(reportError)
              }
            >
              {textStyle && (
                <TextButton
                  style={textStyle}
                  onChange={(change) =>
                    editor
                      .transform(
                        setTextStyle(
                          getShownElements(),
                          selectedIds.current,
                          change,
                        ),
                      )
                      ?.catch(reportError)
                  }
                />
              )}
            </SelectionBar>
          )}
          {isArranging && hasSelection && (
            <ArrangeSheet
              elements={getShownElements()}
              selectedIds={selectedIds.current}
              editingGroupId={editingGroupId.current}
              zoom={position.value.scale}
              onTransform={(changed) =>
                editor.transform(changed)?.catch(reportError)
              }
              onClose={() => setIsArranging(false)}
            />
          )}
          {choice && (
            <ContextMenu
              at={{
                x: position.value.x + choice.at.x * position.value.scale,
                y: position.value.y + choice.at.y * position.value.scale,
              }}
              view={size}
              items={choice.items}
              onClose={() => setChoice(null)}
            />
          )}
          {menuAt && (
            <ContextMenu
              at={{
                x: position.value.x + menuAt.x * position.value.scale,
                y: position.value.y + menuAt.y * position.value.scale,
              }}
              view={size}
              items={menuItems}
              onClose={() => setMenuAt(null)}
            />
          )}
          {settings.isSystemDesign && !isZen && !isViewMode && (
            <MovableBar
              edge={barEdge}
              page={size}
              onMove={(edge) => changeSettings({ componentBarEdge: edge })}
            >
              <ComponentBar
                edge={barEdge}
                tools={
                  <>
                    <Button
                      label="Lasso"
                      isSelected={tool.kind === "select" && !tool.isBox}
                      onPress={() =>
                        changeTool({ ...tool, kind: "select", isBox: false })
                      }
                    />
                    <Button
                      label="Double arrow"
                      isSelected={tool.kind === "arrow" && !!tool.isDoubleArrow}
                      onPress={() =>
                        changeTool({
                          ...tool,
                          kind: "arrow",
                          isDoubleArrow: true,
                        })
                      }
                    />
                  </>
                }
                onPlace={placeAtCenter}
                onDrag={dragComponent}
              />
            </MovableBar>
          )}
          {settings.hasMinimap && !isZen && size.width > 0 && (
            <Minimap
              items={[...shown.current.values()].map(({ item }) => item)}
              around={HOME}
              position={position}
              view={size}
              paper={colors.paper}
              onShow={(x, y) =>
                showPosition({
                  x: size.width / 2 - x * position.value.scale,
                  y: size.height / 2 - y * position.value.scale,
                  scale: position.value.scale,
                })
              }
            />
          )}
          {isSearching && !isZen && (
            <SearchPanel
              onSearch={(query) => search(getShownElements(), query)}
              onPick={(id) => {
                // (a label shows its shape)
                const found = editor.getElement(id);
                const target =
                  (found?.type === "text" && found.containerId) || id;
                const item = shown.current.get(target)?.item;
                if (item) {
                  showPosition(fitBounds(item.bounds, size, minScale, 1));
                }
                if (!isViewMode) {
                  changeTool({ ...tool, kind: "select" });
                  setSelection([target]);
                }
              }}
              onClose={() => setIsSearching(false)}
            />
          )}
          {isPalette && (
            <CommandPalette
              commands={getCommands()}
              onClose={() => setIsPalette(false)}
            />
          )}
          {isAbout && <AboutSheet onClose={() => setIsAbout(false)} />}
          {isMermaid && (
            <MermaidSheet
              onInsert={addDiagram}
              onClose={() => setIsMermaid(false)}
            />
          )}
          {isHelp && (
            <HelpSheet keys={KEYS_HELP} onClose={() => setIsHelp(false)} />
          )}
          {isMenuOpen && (
            <MainMenu
              items={mainMenuItems}
              onClose={() => setIsMenuOpen(false)}
            >
              <CanvasColors
                color={canvasColor}
                onChange={(color) => {
                  setCanvasColor(color);
                  note
                    .saveAppState?.({ viewBackgroundColor: color })
                    .catch(reportError);
                }}
              />
            </MainMenu>
          )}
          {isStats && !isZen && !isViewMode && (
            <StatsPanel
              stats={getStats(getSelected(), editor.getElementsMap())}
              elementCount={
                selectedIds.current.size || getShownElements().length
              }
              onChange={(key, value) =>
                editor
                  .transform(
                    setStat(
                      getShownElements(),
                      selectedIds.current,
                      key,
                      value,
                      position.value.scale,
                    ),
                  )
                  ?.catch(reportError)
              }
              onClose={() => setIsStats(false)}
            />
          )}
          {isLibraryOpen && libraryStore && (
            <LibrarySheet
              store={libraryStore}
              images={images.current}
              getSelection={() =>
                selectedIds.current.size
                  ? getExportScene(editor, selectedIds.current).stored
                  : []
              }
              onPlace={placeLibraryItem}
              onMessage={showHint}
              onClose={() => setIsLibraryOpen(false)}
            />
          )}
          {isFileOpen && (
            <FileSheet
              note={{
                ...note,
                // (as it is now)
                appState: {
                  ...note.appState,
                  viewBackgroundColor: canvasColor,
                },
              }}
              getScene={(isSelectionOnly) =>
                getExportScene(
                  editor,
                  isSelectionOnly ? selectedIds.current : null,
                )
              }
              images={images.current}
              hasSelection={hasSelection}
              onOpen={(document, canWrite) => onOpenFile?.(document, canWrite)}
              onMessage={showHint}
              onClose={() => setIsFileOpen(false)}
            />
          )}
          {isTesting && (
            <TestPanel
              penRef={penRef}
              getReceived={() => ({
                ...received.current,
                onPage: shown.current.size + generated.current.length,
              })}
              onClear={clearGenerated}
              onGenerate={generate}
              onReset={() => {
                received.current = { strokes: 0, points: 0 };
                penRef.current?.resetStats().catch(reportError);
              }}
            />
          )}
          {unknown > 0 && (
            <Text
              style={[
                styles.notice,
                { color: ui.text, backgroundColor: ui.notice },
              ]}
              accessibilityLiveRegion="polite"
            >
              {unknown === 1
                ? "1 item can't be shown here. It stays in the note."
                : `${unknown} items can't be shown here. They stay in the note.`}
            </Text>
          )}
          {!hint &&
            !unknown &&
            settings.hasToolHints &&
            !isZen &&
            !isViewMode && (
              <Text
                style={[
                  styles.notice,
                  styles.toolHint,
                  { color: ui.muted, backgroundColor: ui.bar },
                ]}
              >
                {getToolHint(tool.kind, { hasSelection, isLineOpen })}
              </Text>
            )}
          {hint && (
            <Text
              style={[
                styles.notice,
                { color: ui.text, backgroundColor: ui.notice },
              ]}
              accessibilityLiveRegion="polite"
            >
              {hint}
            </Text>
          )}
          {warning && (
            <Text
              style={styles.warning}
              accessibilityRole="alert"
              accessibilityLiveRegion="assertive"
            >
              {warning}
            </Text>
          )}
        </View>
        {!isZen && !isViewMode && (
          <Toolbar
            tool={tool}
            onToolChange={changeTool}
            status={editor.status}
            onUndo={editor.canUndo ? () => editor.undo() : null}
            onRedo={editor.canRedo ? () => editor.redo() : null}
            onToggleTests={() => setIsTesting(!isTesting)}
            onOpenMenu={() => setIsMenuOpen(true)}
            onDragShape={dragShape}
            onAddPicture={addPicture}
            onAddEmbed={askForLink}
          />
        )}
      </View>
    </ThemeContext.Provider>
  );
};

const styles = StyleSheet.create({
  // the page starts under the status bar; the bars float over it
  fill: { flex: 1, paddingTop: StatusBar.currentHeight ?? 0 },
  // (the ink of the pen must not go over the status bar)
  page: { flex: 1, overflow: "hidden" },
  backToContent: { position: "absolute", bottom: 16, alignSelf: "center" },
  done: { position: "absolute", bottom: 16, right: 16 },
  welcome: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    padding: 48,
    pointerEvents: "none",
  },
  welcomeText: { fontSize: 28, textAlign: "center" },
  welcomeHint: { fontSize: 18, textAlign: "center" },
  toolHint: { fontSize: 14, paddingVertical: 4, opacity: 0.9 },
  exit: {
    position: "absolute",
    top: (StatusBar.currentHeight ?? 0) + 8,
    right: 16,
  },
  notice: {
    position: "absolute",
    // under the bars that float over the page
    top: 72,
    alignSelf: "center",
    pointerEvents: "none",
    padding: 8,
    borderRadius: 8,
    fontSize: 16,
    color: "#1e1e1e",
    backgroundColor: "#fff3bf",
  },
  // over the page, which would move under the pen if this took space
  warning: {
    position: "absolute",
    bottom: 48,
    alignSelf: "center",
    pointerEvents: "none",
    padding: 16,
    borderRadius: 8,
    fontSize: 18,
    fontWeight: "bold",
    color: "#ffffff",
    backgroundColor: "#c92a2a",
  },
});
