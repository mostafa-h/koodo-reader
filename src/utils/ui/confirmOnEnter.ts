import type { KeyboardEvent } from "react";

/** For text fields: Enter confirms, unless text is still being composed. */
export const confirmOnEnter =
  (confirm: () => void) => (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    confirm();
  };
