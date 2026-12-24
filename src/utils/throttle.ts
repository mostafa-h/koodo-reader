/**
 * Runs `func` at once, then at most once per `wait`, with one more call at
 * the end. That one gets what was passed first during the wait.
 */
export const throttle = <T extends any[]>(
  func: (...args: T) => void,
  wait = 300
) => {
  let isWaiting = false;
  let next: T | null = null;
  const run = (args: T) => {
    isWaiting = true;
    setTimeout(() => {
      isWaiting = false;
      const waiting = next;
      next = null;
      if (waiting) run(waiting);
    }, wait);
    func(...args);
  };
  return (...args: T) => {
    if (isWaiting) next ??= args;
    else run(args);
  };
};
