export const backgroundList = [
  "rgba(255,255,255,1)",
  "rgba(44,47,49,1)",
  "rgba(233, 216, 188,1)",
  "rgba(197, 231, 207,1)",
];
export const textList = [
  "rgba(0,0,0,1)",
  "rgba(255,255,255,1)",
  "rgba(89, 68, 41,1)",
  "rgba(54, 80, 62,1)",
];
export const themeList = [
  { id: 0, color: "default", title: "Default" },
  { id: 1, color: "#0179CA", title: "Blue" },
  { id: 2, color: "#008F91", title: "Green" },
  { id: 3, color: "#F16464", title: "Red" },
  { id: 4, color: "#6867D1", title: "Purple" },
  { id: 5, color: "#F97316", title: "Orange" },
  { id: 6, color: "#EC4899", title: "Pink" },
  { id: 7, color: "#EAB308", title: "Yellow" },
  { id: 8, color: "#8B5CF6", title: "Violet" },
  { id: 9, color: "#0EA5E9", title: "Sky" },
  { id: 10, color: "#64748B", title: "Slate" },
];

// The three reading themes offered first in the reader. Dark keeps Koodo's
// dark background value, which other code checks to detect dark reading.
export const readingThemes = [
  {
    id: "light",
    title: "Light",
    backgroundColor: "rgba(251,248,242,1)",
    textColor: "rgba(43,39,34,1)",
  },
  {
    id: "sepia",
    title: "Sepia",
    backgroundColor: "rgba(241,229,207,1)",
    textColor: "rgba(77,60,40,1)",
  },
  {
    id: "dark",
    title: "Dark",
    backgroundColor: "rgba(44,47,49,1)",
    textColor: "rgba(232,225,212,1)",
  },
];
