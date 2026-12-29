// S03: pinned colours (and fonts, with their own list), kept on this device: a long press on a swatch pins it
// (or unpins it); the pins are dragged to reorder them.
import { useSyncExternalStore } from "react";

/** as many as fit in one toolbar row */
export const MAX_PINS = 8;

/** Pins the colour at the end, or unpins it if it is pinned. */
export const togglePin = (pins: readonly string[], color: string) =>
  pins.includes(color)
    ? pins.filter((each) => each !== color)
    : [...pins, color].slice(-MAX_PINS);

/** Moves a pin to another place (clamped to the row). */
export const movePin = (pins: readonly string[], from: number, to: number) => {
  const place = Math.max(0, Math.min(pins.length - 1, to));
  const moved = pins.filter((_, i) => i !== from);
  moved.splice(place, 0, pins[from]);
  return moved;
};

/** The pins of a stored setting: strings only, at most MAX_PINS. */
export const toPins = (stored: unknown): string[] =>
  Array.isArray(stored)
    ? stored
        .filter((each): each is string => typeof each === "string")
        .slice(0, MAX_PINS)
    : [];

/** A list of pins kept on this device (colours here; fonts can have their
 * own), its saving set up by the editor. */
export const createPins = () => {
  let pins: readonly string[] = [];
  let save: (pins: readonly string[]) => void = () => {};
  const listeners = new Set<() => void>();
  const set = (next: readonly string[]) => {
    pins = next;
    save(next);
    listeners.forEach((listener) => listener());
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  return {
    set,
    /** Starts with these pins, saving them with `onSave` as they change;
     * gives the way to disconnect. */
    connect: (
      initial: readonly string[],
      onSave: (pins: readonly string[]) => void,
    ) => {
      save = () => {};
      set(initial);
      save = onSave;
      return () => {
        save = () => {};
      };
    },
    /** the pins, and a change to them */
    usePins: () => ({
      pins: useSyncExternalStore(subscribe, () => pins),
      set,
    }),
  };
};

export const colorPins = createPins();
/** (X02: font families, as text) */
export const fontPins = createPins();
