/** The three looks of a tile, for books and for collections. */
import type { ReactNode } from "react";
import { ConfigService } from "../../utils/core";
import BookProgress from "../bookProgress";
import type { TileActions } from "./useTile";
import "./tile.css";

export interface TileParts {
  tile: TileActions;
  /** What is inside the cover box. */
  picture: ReactNode;
  /** The box is a part of the drawn cover, not a frame around a picture. */
  isDrawn?: boolean;
  title: string;
  /** Before the title. */
  mark?: ReactNode;
  /** Under the title: the author, or how many books. */
  byline: string;
  description?: string;
  percentage?: string;
}

const Title = ({
  as: Tag = "p",
  className,
  parts: { mark, title },
  ...rest
}: {
  as?: "p" | "span";
  className: string;
  parts: TileParts;
  onClick?: TileActions["press"]["onClick"];
}) => (
  <Tag className={className} title={title} {...rest}>
    {mark}
    {title}
  </Tag>
);

export const CardLook = (parts: TileParts) => {
  const { tile, picture, isDrawn, byline, percentage } = parts;
  const isWhole = ConfigService.getReaderConfig("isDisableCrop") === "yes";
  return (
    <div
      className={
        "book-list-item" +
        (isWhole ? " has-whole-cover" : "") +
        tile.className
      }
      {...tile.outer}
    >
      <div className="tile-frame">
        <div
          ref={tile.coverRef}
          className={"book-item-cover" + (isDrawn ? " is-generated" : "")}
          {...tile.opener}
        >
          {picture}
        </div>
        {tile.tick}
      </div>
      <Title className="book-item-title" parts={parts} {...tile.press} />
      {byline && <p className="book-item-author">{byline}</p>}
      <div className="tile-foot">
        <BookProgress percentage={percentage} />
        {tile.actions}
      </div>
    </div>
  );
};

export const ListLook = (parts: TileParts) => {
  const { tile, picture, isDrawn, byline, percentage } = parts;
  return (
    <div className={"book-list-item-container" + tile.className} {...tile.outer}>
      <div className="tile-frame">
        <div
          ref={tile.coverRef}
          className={"book-item-list-cover" + (isDrawn ? " is-generated" : "")}
          {...tile.press}
        >
          {picture}
        </div>
        {tile.tick}
      </div>
      <div className="tile-text" {...tile.opener}>
        <Title as="span" className="tile-text__title" parts={parts} />
        <span className="tile-text__byline">{byline}</span>
      </div>
      <BookProgress percentage={percentage} />
      <div className="tile-foot">{tile.actions}</div>
    </div>
  );
};

export const CoverLook = (parts: TileParts) => {
  const { tile, picture, isDrawn, byline, description, percentage } = parts;
  return (
    <div className={"book-list-cover-item" + tile.className} {...tile.outer}>
      <div className="tile-frame">
        <div
          ref={tile.coverRef}
          className={"book-cover-item-cover" + (isDrawn ? " is-generated" : "")}
          {...tile.opener}
        >
          {picture}
        </div>
        {tile.tick}
      </div>
      <div className="tile-text">
        <Title
          className="book-cover-item-title"
          parts={parts}
          {...tile.press}
        />
        <p className="book-cover-item-author">{byline}</p>
        {description && <p className="book-cover-item-desc">{description}</p>}
        <div className="tile-foot">
          <BookProgress percentage={percentage} />
          {tile.actions}
        </div>
      </div>
    </div>
  );
};

export const LOOKS = { card: CardLook, list: ListLook, cover: CoverLook };
export type TileView = keyof typeof LOOKS;
