import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useAppStore } from "../../store/useAppStore";
import { clampMenuPosition } from "../../utils/ui/menuPosition";
import ActionDialog from "../dialogs/actionDialog";

interface Props {
  left: number;
  top: number;
}

/** The menu of a book, moved so that all of it is in the window. */
const TileMenu = ({ left, top }: Props) => {
  const handleActionDialog = useAppStore((s) => s.handleActionDialog);
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Props | null>(null);

  useLayoutEffect(() => {
    const menu = ref.current?.querySelector<HTMLElement>(
      ".action-dialog-container"
    );
    if (menu)
      setPlace(
        clampMenuPosition(left, top, menu.offsetWidth, menu.offsetHeight)
      );
  }, [left, top]);

  useEffect(() => {
    const closeOutside = (event: Event) => {
      if (!ref.current?.contains(event.target as Node))
        handleActionDialog(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      handleActionDialog(false);
    };
    document.addEventListener("pointerdown", closeOutside, true);
    document.addEventListener("scroll", closeOutside, true);
    window.addEventListener("keydown", closeOnEscape, true);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      document.removeEventListener("scroll", closeOutside, true);
      window.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [handleActionDialog]);

  return (
    <div
      ref={ref}
      className="tile-menu"
      onContextMenu={(event) => event.preventDefault()}
    >
      {/* Its submenus go by where it was first drawn. */}
      <ActionDialog
        key={place ? "placed" : "measured"}
        {...(place || { left, top })}
      />
    </div>
  );
};

export default TileMenu;
