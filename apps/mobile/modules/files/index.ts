import { requireNativeModule } from "expo";

import type { EventSubscription } from "expo";

/** a document of another app, which the app may read and maybe write */
export type Document = { uri: string; name: string };

/** what another app dropped: a file copied to the app's cache, or text */
export type DroppedItem =
  | { uri: string; mimeType: string; name: string }
  | { text: string };

type FilesModule = {
  /** Android's file picker; null if the user goes back */
  open(mimeTypes: string[]): Promise<Document | null>;
  /** Android's "create document"; null if the user goes back */
  create(name: string, mimeType: string): Promise<Document | null>;
  read(uri: string): Promise<Uint8Array>;
  /** as UTF-8 */
  readText(uri: string): Promise<string>;
  getName(uri: string): Promise<string>;
  /** replaces the whole content */
  write(uri: string, bytes: Uint8Array): Promise<void>;
  /** the share sheet, for one file */
  share(name: string, mimeType: string, bytes: Uint8Array): Promise<void>;
  copyFile(name: string, bytes: Uint8Array): Promise<void>;
  /** the clipboard's file (an image from another app); text is Pen's */
  pasteFile(): Promise<{ mimeType: string; bytes: Uint8Array } | null>;
  /** the file shared to the app as it started, once */
  getShared(): Promise<string | null>;
  watchDrops(): Promise<void>;
  addListener(
    event: "onShared",
    listener: (event: { uri: string }) => void,
  ): EventSubscription;
  addListener(
    event: "onDrop",
    listener: (event: { x: number; y: number; items: DroppedItem[] }) => void,
  ): EventSubscription;
};

export const Files = requireNativeModule<FilesModule>("Files");
