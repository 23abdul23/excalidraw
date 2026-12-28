// Whether the pen is writing, so that the bars can ignore a palm meanwhile.
let isDown = false;
let count = 0;

export const setPenDown = (value: boolean) => {
  isDown = value;
  if (value) {
    count++;
  }
};

/** To be called when a touch starts. Returns whether it was a palm: whether
 * the pen was down at any time since. */
export const watchForPen = () => {
  const wasDown = isDown;
  const countBefore = count;
  return () => wasDown || isDown || count !== countBefore;
};
