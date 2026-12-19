import React, { useId } from "react";
import "./switchRow.css";

export type SwitchRowVariant = "dialog" | "setting" | "panel";

export interface SwitchRowProps {
  title: React.ReactNode;
  isEnabled: boolean;
  onClick: () => void;
  variant?: SwitchRowVariant;
  style?: React.CSSProperties;
  titleStyle?: React.CSSProperties;
}

/**
 * A labelled on/off switch. The switch itself is the focusable control
 * (role="switch"); the title labels it and is clickable too.
 */
const SwitchRow = ({
  title,
  isEnabled,
  onClick,
  variant = "dialog",
  style,
  titleStyle,
}: SwitchRowProps) => {
  const labelId = useId();
  const toggle = (event: React.SyntheticEvent) => {
    event.stopPropagation();
    onClick();
  };
  const switchNode = (
    <span
      role="switch"
      tabIndex={0}
      aria-checked={isEnabled}
      aria-labelledby={labelId}
      className={"single-control-switch ui-switch" + (isEnabled ? " is-on" : "")}
      onClick={toggle}
      onKeyDown={(event) => {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          toggle(event);
        }
      }}
    >
      <span className="single-control-button ui-switch__knob"></span>
    </span>
  );
  const titleNode = (className: string) => (
    <span
      id={labelId}
      className={className}
      style={titleStyle}
      onClick={toggle}
    >
      {title}
    </span>
  );

  if (variant === "dialog") {
    return (
      <div className="scale-page-fit-switch" style={style}>
        {titleNode("scale-page-fit-switch-title")}
        {switchNode}
      </div>
    );
  }

  if (variant === "panel") {
    return (
      <div className="single-control-switch-container" style={style}>
        {titleNode("single-control-switch-title")}
        {switchNode}
      </div>
    );
  }

  return (
    <div className="setting-dialog-new-title setting-switch-row" style={style}>
      {titleNode("setting-switch-row__title")}
      {switchNode}
    </div>
  );
};

export default SwitchRow;
