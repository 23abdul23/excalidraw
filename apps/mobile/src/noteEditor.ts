import { arrayToMap } from "@excalidraw/common";
import {
  fixBindingsAfterDeletion,
  isFrameLikeElement,
  newElementWith,
  syncMovedIndices,
} from "@excalidraw/element";

import { restoreElement } from "excalidraw-restore";

import type {
  ExcalidrawElement,
  ElementsMap,
  ExcalidrawFreeDrawElement,
  NonDeletedExcalidrawElement,
  OrderedExcalidrawElement,
} from "@excalidraw/element/types";

import { logError } from "./errors";
import { getErasedIds } from "./eraser";

import type { NoteSession } from "./storage/notes";

/**
 * - `failed`: the last write failed, and is tried again until it works
 * - `outvoted`: the note has a newer version of something that was changed here
 */
export type SaveStatus = "saved" | "saving" | "failed" | "outvoted";

type Patch = Record<string, unknown>;

/** what a step of the history changed of each element, and what was before */
type Step = Map<string, { before: Patch; after: Patch }>;

const RETRY_DELAY = 2000;

/** kept by the saved version: they are new with every version */
const IGNORED_KEYS = new Set(["version", "versionNonce", "updated", "seed"]);

const isEqual = (a: unknown, b: unknown) =>
  a === b ||
  (typeof a === "object" &&
    typeof b === "object" &&
    JSON.stringify(a) === JSON.stringify(b));

/** bottom to top (indices compare as text) */
const byIndex = (a: OrderedExcalidrawElement, b: OrderedExcalidrawElement) =>
  a.index < b.index ? -1 : a.index > b.index ? 1 : 0;

/** those that `restoreElement` keeps */
const KNOWN_TYPES = new Set<string>([
  "text",
  "freedraw",
  "image",
  "line",
  "draw",
  "arrow",
  "ellipse",
  "rectangle",
  "diamond",
  "iframe",
  "embeddable",
  "stickynote",
  "magicframe",
  "frame",
]);

/** The elements of the open note: changes them, saves them, and undoes that. */
export class NoteEditor {
  status: SaveStatus = "saved";
  /**
   * how many elements aren't deleted, but of a type the app doesn't know (the
   * app only ever changes those it knows, so this stays)
   */
  readonly unknownCount: number;

  /**
   * As they are saved, also of types the app doesn't know, and those deleted
   * since the note was opened, to bring them back
   */
  private elements: Map<string, OrderedExcalidrawElement>;
  /** what is shown of each saved version: repaired, as files can be old */
  private shown = new WeakMap<object, NonDeletedExcalidrawElement | null>();
  private top: OrderedExcalidrawElement | undefined;

  private undoSteps: Step[] = [];
  private redoSteps: Step[] = [];

  /** the latest version of what isn't in the database yet */
  private unsaved = new Map<string, OrderedExcalidrawElement>();
  private writing: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private save: NoteSession["save"];

  constructor(
    { elements, save }: Pick<NoteSession, "elements" | "save">,
    /** called with the ids of changed elements; none if only the rest changed */
    private onChange: (ids: string[]) => void,
  ) {
    const ordered = elements as unknown as OrderedExcalidrawElement[];
    this.elements = new Map(ordered.map((element) => [element.id, element]));
    this.top = ordered[ordered.length - 1];
    this.unknownCount = ordered.filter(
      ({ type, isDeleted }) => !isDeleted && !KNOWN_TYPES.has(type),
    ).length;
    this.save = save;
  }

  get canUndo() {
    return this.undoSteps.length > 0;
  }

  get canRedo() {
    return this.redoSteps.length > 0;
  }

  /** bottom to top, for the first drawing */
  getIds() {
    return [...this.elements.keys()];
  }

  /**
   * The element as it is shown, unless it's deleted or of a type the app
   * doesn't know. Only for showing: what is saved stays as it was.
   */
  getElement(id: string): NonDeletedExcalidrawElement | null {
    const element = this.elements.get(id);
    if (!element || element.isDeleted) {
      return null;
    }
    let shown = this.shown.get(element);
    if (shown === undefined) {
      shown = restoreElement(
        element,
        this.getElementsMap(),
        null,
      ) as NonDeletedExcalidrawElement | null;
      this.shown.set(element, shown);
    }
    return shown;
  }

  /** E02: as they are saved, unknown types included, bottom to top */
  getStored(): readonly OrderedExcalidrawElement[] {
    return [...this.elements.values()].filter(({ isDeleted }) => !isDeleted);
  }

  /** for the engine's functions that look up other elements */
  getElementsMap() {
    return this.elements as unknown as ElementsMap;
  }

  /** The stroke, unless it's deleted. */
  getStroke(id: string) {
    const element = this.getElement(id);
    return element?.type === "freedraw" ? element : null;
  }

  /**
   * Adds a new element (on top, or below `belowId`), and saves `changed` as `transform` does (as
   * shapes an arrow binds to), in one step. Resolves once it is saved, or its
   * first write has failed.
   */
  add(
    added: ExcalidrawElement,
    changed: readonly NonDeletedExcalidrawElement[] = [],
    /** goes just below this element, as a bucket fill; else on top */
    belowId?: string,
  ) {
    const element = { ...added } as OrderedExcalidrawElement;
    const ordered = [...this.elements.values()];
    const at = belowId ? ordered.findIndex(({ id }) => id === belowId) : -1;
    if (at < 0) {
      syncMovedIndices(
        this.top ? [this.top, element] : [element],
        arrayToMap([element]),
      );
      this.top = element;
    } else {
      // (only the new one gets an index, between its neighbours)
      syncMovedIndices(
        at > 0
          ? [ordered[at - 1], element, ordered[at]]
          : [element, ordered[at]],
        arrayToMap([element]),
      );
      ordered.splice(at, 0, element);
      this.elements = new Map(ordered.map((each) => [each.id, each]));
    }
    const step = this.getPatches(changed);
    const patched = this.patch(step, "after");
    step.set(element.id, {
      before: { isDeleted: true },
      after: { isDeleted: false },
    });
    this.addStep(step);
    return this.change([element, ...patched]);
  }

  /**
   * Adds new elements that have their indices already (as duplicates, in
   * place among the others), or on top in their order (`isOnTop`, as pasted
   * ones), and saves `changed`, in one step.
   */
  addAll(
    added: readonly ExcalidrawElement[],
    changed: readonly NonDeletedExcalidrawElement[] = [],
    isOnTop = false,
  ) {
    const elements = added.map(
      (element) => ({ ...element } as OrderedExcalidrawElement),
    );
    if (isOnTop) {
      syncMovedIndices(
        this.top ? [this.top, ...elements] : elements,
        arrayToMap(elements),
      );
    }
    const ordered = [...this.elements.values(), ...elements].sort(byIndex);
    this.elements = new Map(ordered.map((each) => [each.id, each]));
    this.top = ordered[ordered.length - 1];
    const step = this.getPatches(changed);
    const patched = this.patch(step, "after");
    for (const { id } of elements) {
      step.set(id, {
        before: { isDeleted: true },
        after: { isDeleted: false },
      });
    }
    this.addStep(step);
    return this.change([...elements, ...patched]);
  }

  /** Deletes the elements that the eraser's points (x, y, pressure) touch. */
  erase(eraser: readonly number[]) {
    const elements = this.getIds().flatMap((id) => this.getElement(id) ?? []);
    this.delete(getErasedIds(elements, eraser));
  }

  /**
   * Deletes these elements and their labels, in one step of the history,
   * with what that changes of the rest, as on the website: arrows bound to
   * them come loose, and what was in a deleted frame stays, out of it.
   */
  delete(ids: readonly string[]) {
    const labels = ids.flatMap(
      (id) =>
        this.getElement(id)?.boundElements?.flatMap(({ id, type }) =>
          type === "text" && this.getElement(id) ? [id] : [],
        ) ?? [],
    );
    const deleted = [...new Set([...ids, ...labels])].filter((id) =>
      this.getElement(id),
    );
    if (deleted.length) {
      const isDeleted = new Set(deleted);
      // (the engine changes them in place)
      const copies = this.getIds().flatMap((id) => {
        const element = this.getElement(id);
        return element ? [{ ...element }] : [];
      });
      const gone = copies.filter(({ id }) => isDeleted.has(id));
      fixBindingsAfterDeletion(copies, gone);
      const frames = new Set(
        gone.filter(isFrameLikeElement).map(({ id }) => id),
      );
      const step = this.getPatches(
        copies
          .filter(({ id }) => !isDeleted.has(id))
          .map((element) =>
            element.frameId && frames.has(element.frameId)
              ? { ...element, frameId: null }
              : element,
          ),
      );
      for (const id of deleted) {
        step.set(id, {
          before: { isDeleted: false },
          after: { isDeleted: true },
        });
      }
      this.addStep(step);
      return this.apply(step, "after");
    }
  }

  /**
   * Saves elements changed from how they are shown, as by moving them. Only
   * what differs from the shown copy is written over what is saved, so that
   * what the app doesn't know of the element stays.
   */
  transform(changed: readonly NonDeletedExcalidrawElement[]) {
    const step = this.getPatches(changed);
    if (step.size) {
      this.addStep(step);
      return this.apply(step, "after");
    }
  }

  /** what differs from the shown copies, as a step of the history */
  private getPatches(changed: readonly NonDeletedExcalidrawElement[]) {
    const step: Step = new Map();
    for (const element of changed) {
      const shown = this.getElement(element.id);
      const saved = this.elements.get(element.id);
      if (!shown || !saved) {
        continue;
      }
      const before: Patch = {};
      const after: Patch = {};
      for (const [key, value] of Object.entries(element)) {
        if (
          !IGNORED_KEYS.has(key) &&
          !isEqual(value, shown[key as keyof typeof shown])
        ) {
          before[key] = saved[key as keyof typeof saved];
          after[key] = value;
        }
      }
      if (Object.keys(after).length) {
        step.set(element.id, { before, after });
      }
    }
    return step;
  }

  undo() {
    const step = this.undoSteps.pop();
    if (step) {
      this.redoSteps.push(step);
      this.apply(step, "before");
    }
  }

  redo() {
    const step = this.redoSteps.pop();
    if (step) {
      this.undoSteps.push(step);
      this.apply(step, "after");
    }
  }

  private addStep(step: Step) {
    this.undoSteps.push(step);
    this.redoSteps = [];
  }

  /** always makes a newer version, also to undo: the older one would lose */
  private apply(step: Step, side: "before" | "after") {
    return this.change(this.patch(step, side));
  }

  private patch(step: Step, side: "before" | "after") {
    return [...step].map(([id, patches]) => {
      const saved = this.elements.get(id)!;
      // (old files can lack a version, and a newer one is needed to win)
      const versioned = Number.isFinite(saved.version)
        ? saved
        : { ...saved, version: 1 };
      return newElementWith(versioned, patches[side] as never);
    });
  }

  private change(changed: OrderedExcalidrawElement[]) {
    let isReordered = false;
    for (const element of changed) {
      const old = this.elements.get(element.id);
      isReordered ||= !!old && old.index !== element.index;
      this.elements.set(element.id, element);
      this.unsaved.set(element.id, element);
    }
    // O01: the order of the map is the order of the indices
    if (isReordered) {
      const ordered = [...this.elements.values()].sort(byIndex);
      this.elements = new Map(ordered.map((each) => [each.id, each]));
      this.top = ordered[ordered.length - 1];
    }
    // a warning stays until the write has worked
    if (this.status === "saved") {
      this.status = "saving";
    }
    // first, so that an error while drawing can't keep it from being saved
    const writing = this.write();
    this.onChange(changed.map(({ id }) => id));
    return writing;
  }

  /** Writes what is unsaved, one save at a time. */
  private write() {
    clearTimeout(this.timer);
    this.writing ??= this.writeAll();
    return this.writing;
  }

  private async writeAll() {
    while (this.unsaved.size) {
      // everything at once, so that no change is saved in part
      const batch = [...this.unsaved.values()];
      let outvoted: string[];
      try {
        outvoted = await this.save(batch);
      } catch (error) {
        logError(error);
        this.timer = setTimeout(() => this.write(), RETRY_DELAY);
        this.finishWriting(this.status === "outvoted" ? "outvoted" : "failed");
        return;
      }
      for (const element of batch) {
        // (it can have changed again meanwhile)
        if (this.unsaved.get(element.id) === element) {
          this.unsaved.delete(element.id);
        }
      }
      if (outvoted.length) {
        logError(`Newer versions are stored of ${outvoted}`);
        this.status = "outvoted";
      }
    }
    this.finishWriting(this.status === "outvoted" ? "outvoted" : "saved");
  }

  private finishWriting(status: SaveStatus) {
    this.writing = null;
    this.status = status;
    this.onChange([]);
  }
}
