import React, { useEffect, useState } from "react";
import "./bookCover.css";

export interface BookCoverProps {
  /** Image URL. When missing or broken, a typographic cover is generated. */
  src?: string;
  title: string;
  author?: string;
  /** Width in px or any CSS length. Height follows the cover's own ratio. */
  width?: number | string;
  /** Set when the title is not shown next to the cover, so it gets alt text. */
  standalone?: boolean;
  shadow?: boolean;
  className?: string;
}

// Earthy palettes for generated covers: [background, text, ornament].
const PALETTES: [string, string, string][] = [
  ["#5c6b3c", "#f3ebdb", "#d9c9a3"], // olive
  ["#6e2b2b", "#f3e6d8", "#d4a373"], // oxblood
  ["#26364a", "#efe7d8", "#c9a96b"], // ink
  ["#c89b4a", "#2b2722", "#2b2722"], // ochre
  ["#2f4a3a", "#ede3cf", "#b8a06a"], // forest
  ["#4e3650", "#f1e6da", "#cfae8a"], // plum
  ["#a0522d", "#fbf3e6", "#f0d9b5"], // rust
  ["#efe5d2", "#2b2722", "#8c3b2e"], // paper
  ["#4a5560", "#f3ede2", "#d8c7a6"], // slate
  ["#b7c0a0", "#2b2722", "#4d5a32"], // sage
];
const LAYOUTS = ["frame", "band", "classic"] as const;

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

export const GeneratedCover: React.FC<{ title: string; author?: string }> = ({
  title = "",
  author,
}) => {
  const h = hash(title + "|" + (author || ""));
  const [bg, fg, orn] = PALETTES[h % PALETTES.length];
  const layout = LAYOUTS[(h >>> 4) % LAYOUTS.length];
  // Longer titles get a smaller size, and the longest word must fit on one
  // line (about 0.56em per character in DM Serif Display, 78cqw of room).
  const len = title.length;
  const longestWord = Math.max(...title.split(/\s+/).map((w) => w.length), 1);
  const byLength = len > 40 ? 9 : len > 24 ? 10.5 : len > 14 ? 12.5 : 15;
  const titleSize = Math.min(byLength, 78 / (0.56 * longestWord));
  return (
    <div
      className={`ui-cover__generated ui-cover__generated--${layout}`}
      style={
        {
          "--cover-bg": bg,
          "--cover-fg": fg,
          "--cover-orn": orn,
          "--cover-title-size": titleSize + "cqw",
        } as React.CSSProperties
      }
    >
      {layout === "classic" && author && (
        <span className="ui-cover__author">{author}</span>
      )}
      <span className="ui-cover__title">{title}</span>
      <span className="ui-cover__ornament" />
      {layout !== "classic" && author && (
        <span className="ui-cover__author">{author}</span>
      )}
    </div>
  );
};

const BookCover: React.FC<BookCoverProps> = ({
  src,
  title,
  author,
  width,
  standalone = false,
  shadow = true,
  className,
}) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const showImage = !!src && !failed;
  return (
    <div
      className={`ui-cover ${showImage ? "has-image" : "is-generated"}${shadow ? " ui-cover--shadow" : ""}${className ? " " + className : ""}`}
      style={{ width }}
      role={standalone ? "img" : undefined}
      aria-label={standalone ? title + (author ? ", " + author : "") : undefined}
      aria-hidden={standalone ? undefined : true}
    >
      {showImage ? (
        <img
          className="ui-cover__image"
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
        />
      ) : (
        <GeneratedCover title={title} author={author} />
      )}
    </div>
  );
};

export default BookCover;
