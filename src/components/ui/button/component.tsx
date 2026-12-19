import React from "react";
import Icon, { IconName } from "../icon";
import "./button.css";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "quiet";
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  iconPosition?: "start" | "end";
}

const Button: React.FC<ButtonProps> = ({
  variant = "primary",
  size = "md",
  icon,
  iconPosition = "start",
  className,
  children,
  type = "button",
  ...rest
}) => {
  const iconEl = icon ? <Icon name={icon} size={size === "sm" ? 16 : 18} /> : null;
  return (
    <button
      type={type}
      className={`ui-button ui-button--${variant} ui-button--${size}${className ? " " + className : ""}`}
      {...rest}
    >
      {iconPosition === "start" && iconEl}
      {children && <span className="ui-button__label">{children}</span>}
      {iconPosition === "end" && iconEl}
    </button>
  );
};

export default Button;
