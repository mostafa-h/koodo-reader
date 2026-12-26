import React from "react";
import { useTranslation } from "react-i18next";
import Icon from "../ui/icon";
import ProgressBar from "../ui/progressBar";
import "./bookProgress.css";

/**
 * Reading status of a book in the lists: "New", a progress bar with the
 * percentage, or "Finished". `percentage` is the saved value, "0" to "1".
 */
const BookProgress: React.FC<{ percentage?: string; className?: string }> = ({
  percentage,
  className,
}) => {
  const { t } = useTranslation();
  const value = percentage ? parseFloat(percentage) : 0;
  const cls = "book-progress" + (className ? " " + className : "");
  if (!value || isNaN(value)) {
    return <span className={cls + " is-new"}>{t("New book")}</span>;
  }
  if (value >= 1) {
    return (
      <span className={cls + " is-done"}>
        <Icon name="check" size={14} />
        {t("Finished book")}
      </span>
    );
  }
  return (
    <span className={cls}>
      <ProgressBar
        value={value}
        label={t("Reading progress")}
        size="thin"
        showValue
      />
    </span>
  );
};

export default BookProgress;
