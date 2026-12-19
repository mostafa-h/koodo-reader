import React from "react";
import "./progressBar.css";

export interface ProgressBarProps {
  /** 0 to 1. */
  value: number;
  /** Accessible name, e.g. "Reading progress". */
  label: string;
  /** Show the percentage next to the bar. */
  showValue?: boolean;
  size?: "thin" | "regular";
  className?: string;
}

const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  label,
  showValue = false,
  size = "regular",
  className,
}) => {
  const pct = Math.round(Math.min(1, Math.max(0, value || 0)) * 100);
  return (
    <div className={`ui-progress ui-progress--${size}${className ? " " + className : ""}`}>
      <div
        className="ui-progress__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className="ui-progress__fill" style={{ width: pct + "%" }} />
      </div>
      {showValue && <span className="ui-progress__value">{pct}%</span>}
    </div>
  );
};

export default ProgressBar;
