/**
 * Records whether the user last used a keyboard or a pointer, as
 * <html data-input-modality="keyboard|pointer">. Chromium can report
 * :focus-visible after a mouse click when focus moves programmatically,
 * so focus rings on a few custom controls also check this attribute.
 */
let installed = false;

export const installInputModality = () => {
  if (installed || typeof document === "undefined") return;
  installed = true;
  const root = document.documentElement;
  const set = (value: "keyboard" | "pointer") => {
    if (root.dataset.inputModality !== value) root.dataset.inputModality = value;
  };
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      set("keyboard");
    },
    true
  );
  window.addEventListener("pointerdown", () => set("pointer"), true);
  set("pointer");
};
