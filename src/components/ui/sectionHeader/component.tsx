import React from "react";
import Icon from "../icon";
import "./sectionHeader.css";

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  /** Heading level for the document outline (default h2). */
  level?: 1 | 2 | 3;
  actionLabel?: string;
  onAction?: () => void;
  /** Extra controls on the right, e.g. rail arrows. */
  children?: React.ReactNode;
  id?: string;
}

const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  level = 2,
  actionLabel,
  onAction,
  children,
  id,
}) => {
  const Heading = `h${level}` as "h1" | "h2" | "h3";
  return (
    <div className={`ui-section-header ui-section-header--h${level}`}>
      <div className="ui-section-header__text">
        <Heading className="ui-section-header__title" id={id}>
          {title}
        </Heading>
        {subtitle && <p className="ui-section-header__subtitle">{subtitle}</p>}
      </div>
      <div className="ui-section-header__actions">
        {children}
        {actionLabel && onAction && (
          <button
            type="button"
            className="ui-section-header__link"
            onClick={onAction}
          >
            {actionLabel}
            <Icon name="chevron-right" size={16} />
          </button>
        )}
      </div>
    </div>
  );
};

export default SectionHeader;
