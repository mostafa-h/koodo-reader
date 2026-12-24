const STEPS: Record<string, (at: number) => number> = {
  ArrowDown: (at) => at + 1,
  ArrowUp: (at) => (at < 0 ? -1 : at - 1),
  Home: () => 0,
  End: () => -1,
};

/** Up, down, Home and End in a menu, round and round. False for other keys. */
export const moveFocus = (menu: HTMLElement, key: string): boolean => {
  if (!STEPS[key]) return false;
  const items = [
    ...menu.querySelectorAll<HTMLElement>("[role^=menuitem]"),
  ];
  const at = items.indexOf(document.activeElement as HTMLElement);
  items.at(STEPS[key](at) % items.length)?.focus({ preventScroll: true });
  return true;
};
