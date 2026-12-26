import React from "react";
import { useTranslation } from "react-i18next";
import KeptCover from "../../../components/keptCover";
import { Icon } from "../../../components/ui";
import CopyBadges, { Availability, AVAILABILITY_LABELS } from "../copyBadges";

interface Props {
  title: string;
  author: string;
  cover?: string;
  availability: Availability[];
  rating?: number;
  /** Name of the list the book is in, for places that mix lists. */
  listName?: string;
  /** Set while books are being selected. */
  isSelected?: boolean;
  onClick: () => void;
}

/** A Wishlist or Read book: cover, title, author, stars and copies. */
const ReadingCard: React.FC<Props> = ({
  title,
  author,
  cover,
  availability,
  rating,
  listName,
  isSelected,
  onClick,
}) => {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className={"reading-card" + (isSelected ? " is-selected" : "")}
      aria-pressed={isSelected}
      onClick={onClick}
      aria-label={[
        title,
        author,
        listName,
        availability.length
          ? availability.map((kind) => t(AVAILABILITY_LABELS[kind])).join(", ")
          : t("No copy"),
        rating ? t("{{count}} stars", { count: rating }) : "",
      ]
        .filter(Boolean)
        .join(", ")}
    >
      <span className="reading-card__cover">
        <KeptCover src={cover} title={title} author={author} width="100%" />
        {isSelected !== undefined && (
          <span className="reading-card__check" aria-hidden="true">
            {isSelected && <Icon name="check" size={14} />}
          </span>
        )}
      </span>
      {listName && (
        <span className="reading-card__list" aria-hidden="true">
          {listName}
        </span>
      )}
      <span className="reading-card__title">{title}</span>
      {author && <span className="reading-card__author">{author}</span>}
      {rating ? (
        <span className="reading-card__rating" aria-hidden="true">
          {"★".repeat(rating)}
          <span className="reading-card__rating-empty">
            {"★".repeat(5 - rating)}
          </span>
        </span>
      ) : null}
      <span className="reading-card__badges" aria-hidden="true">
        <CopyBadges items={availability} compact />
      </span>
    </button>
  );
};

export default ReadingCard;
