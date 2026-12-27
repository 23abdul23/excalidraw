import { vi } from "vitest";

import { STORAGE_KEYS } from "../../app_constants";

import { loadEditorMode, saveEditorMode } from "./editorMode";

const KEY = STORAGE_KEYS.LOCAL_STORAGE_EDITOR_MODE;

describe("editor mode preference", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("defaults to normal", () => {
    expect(loadEditorMode()).toBe("normal");
  });

  it("remembers the saved mode", () => {
    saveEditorMode("system-design");
    expect(loadEditorMode()).toBe("system-design");
    saveEditorMode("normal");
    expect(loadEditorMode()).toBe("normal");
  });

  it.each(["", "SYSTEM-DESIGN", '"system-design"', "null", "{}"])(
    "treats the unknown value %j as normal",
    (value) => {
      localStorage.setItem(KEY, value);
      expect(loadEditorMode()).toBe("normal");
    },
  );

  it("survives storage that throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const denied = () => {
      throw new Error("denied");
    };
    vi.stubGlobal("localStorage", { getItem: denied, setItem: denied });

    expect(loadEditorMode()).toBe("normal");
    expect(() => saveEditorMode("system-design")).not.toThrow();
  });

  it("only writes its own key", () => {
    saveEditorMode("system-design");
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem(KEY)).toBe("system-design");
  });
});
