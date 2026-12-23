import React from "react";
import { Icon, type IconName } from "../../components/ui";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

interface SegmentedProps<T extends string> {
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Shows only the icons, with the labels as tooltips. */
  isIconOnly?: boolean;
}

/** One choice out of a few, on a grey track with the choice raised. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  isIconOnly,
}: SegmentedProps<T>) {
  return (
    <div className="open-reader-segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          aria-label={isIconOnly ? option.label : undefined}
          data-tip={isIconOnly ? option.label : undefined}
          onClick={() => onChange(option.value)}
        >
          {option.icon && <Icon name={option.icon} size={16} />}
          {!isIconOnly && <span>{option.label}</span>}
        </button>
      ))}
    </div>
  );
}

/** A label on the left with its control on the right. */
export const OptionRow: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => (
  <div className="open-reader-option">
    <span className="open-reader-option-label">{label}</span>
    {children}
  </div>
);

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

export const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  onChange,
  ...range
}) => (
  <label className="open-reader-option">
    <span className="open-reader-option-label">{label}</span>
    <input
      type="range"
      {...range}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
    <output>{value}px</output>
  </label>
);

export const OptionSection: React.FC<{
  title: string;
  children: React.ReactNode;
}> = ({ title, children }) => (
  <fieldset className="open-reader-section">
    <legend>{title}</legend>
    {children}
  </fieldset>
);
