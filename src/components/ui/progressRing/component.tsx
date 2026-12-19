import React from "react";
import "./progressRing.css";

export interface ProgressRingProps {
  /** 0 to 1. */
  value: number;
  label: string;
  size?: number;
  strokeWidth?: number;
  /** Text in the middle; defaults to the percentage. */
  children?: React.ReactNode;
}

const ProgressRing: React.FC<ProgressRingProps> = ({
  value,
  label,
  size = 56,
  strokeWidth = 4,
  children,
}) => {
  const v = Math.min(1, Math.max(0, value || 0));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.round(v * 100);
  return (
    <div
      className="ui-ring"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <svg width={size} height={size} aria-hidden="true">
        <circle
          className="ui-ring__track"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={strokeWidth}
        />
        <circle
          className="ui-ring__fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={strokeWidth}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="ui-ring__label">{children ?? `${pct}%`}</span>
    </div>
  );
};

export default ProgressRing;
