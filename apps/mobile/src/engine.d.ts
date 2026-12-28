// Globals that the engine's sources use, and the website declares.
interface ImportMeta {
  env: Record<string, string | boolean | undefined>;
}
interface Window {
  EXCALIDRAW_EXPORT_SOURCE: string;
  DEBUG_FRACTIONAL_INDICES: boolean;
}
