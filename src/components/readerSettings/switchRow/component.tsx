import { useId, type CSSProperties } from "react";
import * as Switch from "@radix-ui/react-switch";
import "./switchRow.css";

interface Props {
  title: string;
  isEnabled: boolean;
  onClick: () => void;
  /** Where it stands: a page of the settings, or a panel or dialog. */
  variant: "setting" | "panel";
  style?: CSSProperties;
}

const CLASSES = {
  setting: {
    row: "setting-dialog-new-title setting-switch-row",
    title: "setting-switch-row__title",
  },
  panel: {
    row: "single-control-switch-container",
    title: "single-control-switch-title",
  },
};

/** Something that is on or off, with its name. */
const SwitchRow = ({ title, isEnabled, onClick, variant, style }: Props) => {
  const id = useId();
  const classes = CLASSES[variant];
  return (
    // What is around it may have its own clicks.
    <div
      className={classes.row}
      style={style}
      onClick={(event) => event.stopPropagation()}
    >
      <label htmlFor={id} className={classes.title}>
        {title}
      </label>
      <Switch.Root
        id={id}
        className={
          "single-control-switch ui-switch" + (isEnabled ? " is-on" : "")
        }
        checked={isEnabled}
        onCheckedChange={onClick}
      >
        <Switch.Thumb className="ui-switch__knob" />
      </Switch.Root>
    </div>
  );
};

export default SwitchRow;
