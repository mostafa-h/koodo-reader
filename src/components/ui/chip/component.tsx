import React from "react";
import "./chip.css";

export interface ChipProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
}

/** A filter or tag toggle. */
const Chip: React.FC<ChipProps> = ({
  selected = false,
  className,
  children,
  type = "button",
  ...rest
}) => (
  <button
    type={type}
    aria-pressed={selected}
    className={`ui-chip${selected ? " is-selected" : ""}${className ? " " + className : ""}`}
    {...rest}
  >
    {children}
  </button>
);

export default Chip;
