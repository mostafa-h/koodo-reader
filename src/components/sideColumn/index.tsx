import React from "react";
import { createPortal } from "react-dom";
import { SIDE_COLUMN_QUERY, useMediaQuery } from "../../utils/hooks/useMediaQuery";

const SLOT_ID = "app-side-slot";

/**
 * The lighter column on the right, from the top of the window to the bottom.
 * `children` is what most pages show; a page with its own content leaves it
 * empty and fills it with SideContent.
 */
export const SideColumn: React.FC<{ children?: React.ReactNode }> = ({
  children,
}) => (
  <aside className="app-side">
    <div className="app-side__content" id={SLOT_ID}>
      {children}
    </div>
  </aside>
);

/** Shows its children in the side column, or in place on narrower windows. */
export const SideContent: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const hasSideColumn = useMediaQuery(SIDE_COLUMN_QUERY);
  const [slot, setSlot] = React.useState<HTMLElement | null>(null);
  React.useLayoutEffect(() => {
    setSlot(hasSideColumn ? document.getElementById(SLOT_ID) : null);
  }, [hasSideColumn]);
  if (!hasSideColumn) return <>{children}</>;
  return slot ? createPortal(children, slot) : null;
};
