// Release builds close on an uncaught error, and ignore rejected promises.
// Here, the first of them is kept for the ErrorScreen to show.
let message: string | null = null;
let onChange: (() => void) | null = null;

export const getErrorMessage = () => message;

export const setErrorListener = (listener: (() => void) | null) => {
  onChange = listener;
};

const setMessage = (newMessage: string | null) => {
  message = newMessage;
  onChange?.();
};

export const dismissError = () => setMessage(null);

/** Only for Android's log. */
export const logError = (error: unknown) => {
  const { stack = "" } = error instanceof Error ? error : {};
  // Hermes repeats the message in the stack, native code may not
  const text = stack.includes(String(error)) ? stack : `${error}\n${stack}`;
  // the start-up check on GitHub looks for this
  console.error(`Excalli Trial error: ${text}`);
  return text;
};

/**
 * For a worklet's error, which only a string can carry to JavaScript: the
 * label, the message and where it happened.
 */
export const describeError = (label: string, error: unknown) => {
  "worklet";
  const stack = (error as { stack?: unknown } | null)?.stack;
  return `${label}: ${error}${typeof stack === "string" ? `\n${stack}` : ""}`;
};

export const reportError = (error: unknown) => {
  const text = logError(error);
  // the later ones are often only results of the first
  if (message === null) {
    setMessage(text);
  }
};

export const catchErrors = () => {
  ErrorUtils.setGlobalHandler(reportError);
  (globalThis as any).HermesInternal?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (_id: number, error: unknown) => reportError(error),
  });
};
