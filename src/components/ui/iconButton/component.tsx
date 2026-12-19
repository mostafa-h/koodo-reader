import React from "react";
import Icon, { IconName } from "../icon";
import "./iconButton.css";

export interface IconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Required: icon-only buttons need an accessible name. */
  label: string;
  size?: "sm" | "md";
  active?: boolean;
}

const IconButton: React.FC<IconButtonProps> = ({
  icon,
  label,
  size = "md",
  active,
  className,
  type = "button",
  ...rest
}) => (
  <button
    type={type}
    aria-label={label}
    title={label}
    aria-pressed={active}
    className={`ui-icon-button ui-icon-button--${size}${active ? " is-active" : ""}${className ? " " + className : ""}`}
    {...rest}
  >
    <Icon name={icon} size={size === "sm" ? 18 : 20} />
  </button>
);

export default IconButton;
