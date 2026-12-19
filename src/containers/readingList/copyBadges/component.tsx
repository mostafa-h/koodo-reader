import React from "react";
import { useTranslation } from "react-i18next";
import { CopyKind } from "../../../utils/catalog/catalogStore";
import "./copyBadges.css";

/** "library" is an e-book file in this app; the rest are copies elsewhere. */
export type Availability = CopyKind | "library";

export const AVAILABILITY_LABELS: Record<Availability, string> = {
  library: "E-book in library",
  print: "Print copy",
  ebook: "E-book elsewhere",
  audio: "Audiobook",
};
export const AVAILABILITY_ORDER: Availability[] = ["library", "print", "ebook", "audio"];

/** Small labels that say which copies of a book the user has. */
const CopyBadges: React.FC<{ items: Availability[]; compact?: boolean }> = ({
  items,
  compact,
}) => {
  const { t } = useTranslation();
  const sorted = AVAILABILITY_ORDER.filter((kind) => items.includes(kind));
  return (
    <ul
      className={"copy-badges" + (compact ? " copy-badges--compact" : "")}
      aria-label={t("Copies")}
    >
      {sorted.length === 0 ? (
        <li className="copy-badge copy-badge--none">{t("No copy")}</li>
      ) : (
        sorted.map((kind) => (
          <li key={kind} className={"copy-badge copy-badge--" + kind}>
            <span className="copy-badge__dot" aria-hidden="true" />
            {t(AVAILABILITY_LABELS[kind])}
          </li>
        ))
      )}
    </ul>
  );
};

export default CopyBadges;
