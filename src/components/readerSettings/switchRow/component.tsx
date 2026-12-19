import React, { useId } from "react";
import * as Switch from "@radix-ui/react-switch";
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
 * A labelled on/off switch built on Radix Switch: a real button with
 * role="switch"; the title is its <label>, so clicking it toggles too.
 */
const SwitchRow = ({
  title,
  isEnabled,
  onClick,
  variant = "dialog",
  style,
  titleStyle,
}: SwitchRowProps) => {
  const switchId = useId();
  const switchNode = (
    <Switch.Root
      id={switchId}
      checked={isEnabled}
      onCheckedChange={() => onClick()}
      onClick={(event) => event.stopPropagation()}
      className={"single-control-switch ui-switch" + (isEnabled ? " is-on" : "")}
    >
      <Switch.Thumb className="single-control-button ui-switch__knob" />
    </Switch.Root>
  );
  const titleNode = (className: string) => (
    <label
      htmlFor={switchId}
      className={className}
      style={titleStyle}
      onClick={(event) => event.stopPropagation()}
    >
      {title}
    </label>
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
