import React from "react";

// Thin line icons for the new interface (24px grid, 1.5px stroke, currentColor).
// The older IcoMoon font stays in use for existing screens.
const paths = {
  "chevron-left": <path d="M15 5l-7 7 7 7" />,
  "chevron-right": <path d="M9 5l7 7-7 7" />,
  "arrow-right": <path d="M5 12h14M13 6l6 6-6 6" />,
  home: (
    <>
      <path d="M4 10.5L12 4l8 6.5" />
      <path d="M6 9v10h12V9" />
    </>
  ),
  library: (
    <>
      <path d="M5 4v16M9 4v16" />
      <path d="M13.5 5.2l3.8-1 3.7 14.6-3.8 1z" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </>
  ),
  journal: (
    <>
      <path d="M6 4h11a1 1 0 011 1v15H7a1 1 0 01-1-1z" />
      <path d="M6 17h12M10 8h5M10 11h5" />
    </>
  ),
  bookmark: <path d="M7 4h10v16l-5-4-5 4z" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4 4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  flame: (
    <path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.4 2.6-5 3.4-8.4 1.8 1.2 2.6 3 2.6 4.6 1-.8 1.6-2 1.6-3.4 2.4 1.8 4.4 4.4 4.4 7.2 0 3.2-2.4 5.6-6 5.6z" />
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  more: (
    <>
      <circle cx="6" cy="12" r="0.8" />
      <circle cx="12" cy="12" r="0.8" />
      <circle cx="18" cy="12" r="0.8" />
    </>
  ),
} as const;

export type IconName = keyof typeof paths;

export interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  /** Give a label only when the icon carries meaning on its own. */
  label?: string;
}

const Icon: React.FC<IconProps> = ({ name, size = 20, className, label }) => (
  <svg
    className={"ui-icon" + (className ? " " + className : "")}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    role={label ? "img" : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
    focusable="false"
  >
    {paths[name]}
  </svg>
);

export default Icon;
