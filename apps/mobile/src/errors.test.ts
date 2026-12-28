import { beforeEach, expect, it, vi } from "vitest";

import {
  catchErrors,
  dismissError,
  getErrorMessage,
  reportError,
  setErrorListener,
} from "./errors";

beforeEach(() => {
  dismissError();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("shows the first error until it is dismissed", () => {
  const listener = vi.fn();
  setErrorListener(listener);
  reportError(new TypeError("first"));
  reportError(new Error("second"));
  expect(getErrorMessage()).toMatch(/^TypeError: first\n\s+at /);
  expect(listener).toHaveBeenCalledTimes(1);

  dismissError();
  reportError("third");
  expect(getErrorMessage()).toContain("third");
});

it("keeps the message of an error whose stack lacks it", () => {
  const error = new Error("no GPU");
  error.stack = "at native";
  reportError(error);
  expect(getErrorMessage()).toBe("Error: no GPU\nat native");
});

it("catches uncaught errors and rejected promises", () => {
  const setGlobalHandler = vi.fn();
  const enablePromiseRejectionTracker = vi.fn();
  vi.stubGlobal("ErrorUtils", { setGlobalHandler });
  vi.stubGlobal("HermesInternal", { enablePromiseRejectionTracker });
  catchErrors();

  setGlobalHandler.mock.calls[0][0](new Error("uncaught"), true);
  expect(getErrorMessage()).toContain("uncaught");

  dismissError();
  enablePromiseRejectionTracker.mock.calls[0][0].onUnhandled(0, "rejected");
  expect(getErrorMessage()).toContain("rejected");
});
