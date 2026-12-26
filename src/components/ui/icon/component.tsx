import React from "react";

// Thin line icons for the new interface (24px grid, 1.5px stroke, currentColor).
const paths = {
  "chevron-left": <path d="M15 5l-7 7 7 7" />,
  "chevron-right": <path d="M9 5l7 7-7 7" />,
  "chevron-down": <path d="M5 9l7 7 7-7" />,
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
  // Gear outline from Lucide (ISC licence).
  settings: (
    <>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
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
  heart: (
    <path d="M12 19.5s-7-4.3-7-9.6A3.9 3.9 0 0112 7.6a3.9 3.9 0 017 2.3c0 5.3-7 9.6-7 9.6z" />
  ),
  trash: (
    <>
      <path d="M5 7h14M10 7V5h4v2" />
      <path d="M7 7l1 12h8l1-12" />
    </>
  ),
  note: (
    <>
      <path d="M5 5h14v10l-4 4H5z" />
      <path d="M15 19v-4h4M8.5 9h7M8.5 12h4" />
    </>
  ),
  highlighter: (
    <>
      <path d="M14.5 4.5l5 5-8 8H6.5v-5z" />
      <path d="M4 20h9" />
    </>
  ),
  chart: <path d="M5 19V11M10 19V5M15 19v-6M20 19V9M3.5 19.5h17" />,
  shelf: (
    <>
      <path d="M4 19.5h16" />
      <path d="M6 19V8h3v11M10 19V6h3v13" />
      <path d="M14.4 9.2l2.9-.8 2.6 10.3" />
    </>
  ),
  sidebar: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="1.5" />
      <path d="M9.5 5v14" />
    </>
  ),
  edit: <path d="M5 19l1-4 9.5-9.5 3 3L9 18z" />,
  grid: (
    <path d="M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z" />
  ),
  list: <path d="M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.5M4 12h.5M4 17.5h.5" />,
  "list-detail": (
    <path d="M4 5h5v6H4zM4 13h5v6H4zM12 6h8M12 9.5h5M12 14h8M12 17.5h5" />
  ),
  cloud: (
    <path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5 4.25 4.25 0 0 0 7 18z" />
  ),
  "chevrons-left": <path d="M11 6l-6 6 6 6M18 6l-6 6 6 6" />,
  "chevrons-right": <path d="M13 6l6 6-6 6M6 6l6 6-6 6" />,
  focus: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  hash: <path d="M10 4L8 20M16 4l-2 16M5 9h15M4 15h15" />,
  pin: <path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7" />,
  copy: <path d="M9 9h10v10H9zM5 15V5h10" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  headphones: (
    <>
      <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
      <path d="M4 15h3v5H5a1 1 0 0 1-1-1zM20 15h-3v5h2a1 1 0 0 0 1-1z" />
    </>
  ),
  play: <path d="M8 5.5v13l10-6.5z" />,
  pause: <path d="M8.5 5.5v13M15.5 5.5v13" />,
  stop: <path d="M7 7h10v10H7z" />,
  "sort-down": <path d="M7 5v14M3.5 15.5L7 19l3.5-3.5M13.5 6h7M13.5 11h5M13.5 16h3" />,
  "skip-back": <path d="M6 6v12M18 6l-9 6 9 6z" />,
  "skip-forward": <path d="M18 6v12M6 6l9 6-9 6z" />,
  bold: (
    <path d="M7.5 5h5.25a3.25 3.25 0 0 1 0 6.5H7.5zM7.5 11.5h6a3.75 3.75 0 0 1 0 7.5h-6z" />
  ),
  underline: <path d="M7 4.5v6.5a5 5 0 0 0 10 0V4.5M5.5 20h13" />,
  "underline-wavy": (
    <path d="M7 4v6a5 5 0 0 0 10 0V4M4.5 20c1.25-2 2.5-2 3.75 0s2.5 2 3.75 0 2.5-2 3.75 0 2.5 2 3.75 0" />
  ),
  strikethrough: (
    <path d="M16.5 7.5C16 5.5 14.3 4.5 12 4.5c-2.7 0-4.5 1.3-4.5 3.4 0 1.3.7 2.3 2.5 3.1M4.5 12h15M7.5 16c.4 2.2 2.2 3.5 4.7 3.5 2.7 0 4.6-1.4 4.6-3.7 0-.8-.2-1.5-.6-2" />
  ),
  "text-color": <path d="M6 16.5L12 4l6 12.5M8.2 12h7.6" />,
  "font-size": (
    <path d="M3.5 18.5l5-13 5 13M5.2 14h6.6M15 18.5l3-7.5 3 7.5M16 16h4" />
  ),
  "line-height": (
    <path d="M12 6h8.5M12 12h8.5M12 18h8.5M6 4.5v15M3.5 7L6 4.5 8.5 7M3.5 17L6 19.5 8.5 17" />
  ),
  "align-left": <path d="M4 6h16M4 12h10M4 18h13" />,
  "align-center": <path d="M4 6h16M7 12h10M5.5 18h13" />,
  "align-right": <path d="M4 6h16M10 12h10M7 18h13" />,
  "align-justify": <path d="M4 6h16M4 12h16M4 18h16" />,
  "open-book": (
    <path d="M12 7c-2-1.6-4.7-2-8-2v13c3.3 0 6 .4 8 2 2-1.6 4.7-2 8-2V5c-3.3 0-6 .4-8 2zM12 7v13" />
  ),
  "page-single": <path d="M7 4h10v16H7zM10 8.5h4M10 12h4" />,
  "page-double": <path d="M3.5 5H12v14H3.5zM12 5h8.5v14H12z" />,
  "page-scroll": <path d="M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4" />,
  sparkle: (
    <path d="M12 3.5l1.9 5.1a2.5 2.5 0 0 0 1.5 1.5l5.1 1.9-5.1 1.9a2.5 2.5 0 0 0-1.5 1.5L12 20.5l-1.9-5.1a2.5 2.5 0 0 0-1.5-1.5L3.5 12l5.1-1.9a2.5 2.5 0 0 0 1.5-1.5z" />
  ),
  minus: <path d="M6 12h12" />,
  layers: (
    <path d="M12 4l8.5 4.5L12 13 3.5 8.5zM3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5" />
  ),
  image: (
    <>
      <path d="M4 5h16v14H4z" />
      <circle cx="9" cy="10" r="1.5" />
      <path d="M5 18l5-4.5 3 2.5 3-3 4 4" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  keyboard: (
    <>
      <rect x="3.5" y="6" width="17" height="12" rx="1.5" />
      <path d="M7 9.5h.01M10.3 9.5h.01M13.7 9.5h.01M17 9.5h.01M7 12.2h.01M10.3 12.2h.01M13.7 12.2h.01M17 12.2h.01M8.5 15h7" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-.9 2-1.8 0-1.3-1-1.5-1-2.6 0-.9.7-1.6 1.7-1.6h2.1a3.7 3.7 0 0 0 3.7-3.8c0-4-3.8-7.2-8.5-7.2z" />
      <path d="M8 12h.01M9.5 8.3h.01M14 7.6h.01" />
    </>
  ),
  folder: (
    <path d="M3.5 18V6.5a1 1 0 0 1 1-1h4.7l2.3 2.5h8a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z" />
  ),
  drawer: (
    <path d="M4 13l2.5-7.5h11L20 13v5.5H4zM4 13h4.5l1.2 2.5h4.6l1.2-2.5H20" />
  ),
  sync: (
    <path d="M19.5 10.5A7.8 7.8 0 0 0 5.6 7.6L4 9.5M4 5v4.5h4.5M4.5 13.5a7.8 7.8 0 0 0 13.9 2.9L20 14.5M20 19v-4.5h-4.5" />
  ),
  bulb: (
    <path d="M9 16.5c0-2-3-3.2-3-7a6 6 0 0 1 12 0c0 3.8-3 5-3 7zM9.5 20h5" />
  ),
  replace: (
    <path d="M4 7h11M12 4l3 3-3 3M20 17H9M12 14l-3 3 3 3" />
  ),
  undo: <path d="M8.5 5L4.5 9l4 4M4.5 9h9.5a5 5 0 0 1 0 10H9" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" />
    </>
  ),
  moon: <path d="M19.5 14A8 8 0 0 1 10 4.5a8 8 0 1 0 9.5 9.5z" />,
  "half-circle": (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
    </>
  ),
  more: (
    <>
      <circle cx="6" cy="12" r="0.8" />
      <circle cx="12" cy="12" r="0.8" />
      <circle cx="18" cy="12" r="0.8" />
    </>
  ),
  grip: (
    <>
      {[9, 15].flatMap((x) =>
        [6, 12, 18].map((y) => (
          <circle key={`${x} ${y}`} cx={x} cy={y} r="0.8" />
        ))
      )}
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  bars: <path d="M6 19v-6M12 19V5M18 19V9" />,
  trend: <path d="M3 16.5l6-6.5 4.5 4.5L21 7.5" />,
  download: <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />,
  "line-chart": <path d="M4 4v15.5h16M4 14.5l5-5 4 4 6.5-6" />,
  "book-stack": (
    <path d="M20.5 3.8h-13a3.4 3.4 0 0 0 0 6.8h13c-1.2-2.1-1.2-4.7 0-6.8zM4 13.4h13.5a3.4 3.4 0 0 1 0 6.8H4c1.2-2.1 1.2-4.7 0-6.8z" />
  ),
  squares: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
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
