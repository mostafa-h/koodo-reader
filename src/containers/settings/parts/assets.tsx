/** Files the user added for the app and the reader: pictures and fonts. */
import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button, IconButton, Modal } from "../../../components/ui";
import { AddBar, SmallButton } from ".";
import "./assets.css";

interface TileProps {
  className: string;
  name: string;
  isInApp: boolean;
  isInBook?: boolean;
  onOpen: () => void;
  onDelete: () => void;
  children?: ReactNode;
}

export const Tile = ({
  className,
  name,
  isInApp,
  isInBook,
  onOpen,
  onDelete,
  children,
}: TileProps) => {
  const { t } = useTranslation();
  const badge = [isInApp && t("App"), isInBook && t("Reader")]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className={`setting-tile ${className}${badge ? " is-used" : ""}`}>
      <button
        type="button"
        className="setting-tile__open"
        aria-label={badge ? `${name} (${badge})` : name}
        onClick={onOpen}
      >
        {children}
        {badge && <span className="setting-tile__badge">{badge}</span>}
      </button>
      <IconButton
        icon="trash"
        size="sm"
        className="setting-tile__delete"
        label={`${t("Delete")}: ${name}`}
        onClick={onDelete}
      />
    </div>
  );
};

interface UseButton {
  isOn: boolean;
  /** To use it, and to stop using it. */
  texts: [string, string];
  onChange: (isOn: boolean) => void;
}

interface PreviewProps {
  name: string;
  /** The buttons to use it. */
  uses: UseButton[];
  onClose: () => void;
  children: ReactNode;
}

/** Large, with buttons to use it. */
export const Preview = ({
  name,
  uses,
  onClose,
  children,
}: PreviewProps) => {
  const { t } = useTranslation();
  return (
    <Modal
      title={name}
      size="lg"
      onClose={onClose}
      footer={uses.map(({ isOn, texts, onChange }) => (
        <Button
          key={texts[0]}
          variant={isOn ? "secondary" : "primary"}
          onClick={() => onChange(!isOn)}
        >
          {t(texts[isOn ? 1 : 0])}
        </Button>
      ))}
    >
      {children}
    </Modal>
  );
};

interface AddFileProps {
  accept: string;
  label: string;
  onFile: (file: File) => void;
}

export const AddFile = ({ accept, label, onFile }: AddFileProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <AddBar>
      <SmallButton onClick={() => inputRef.current?.click()}>
        {label}
      </SmallButton>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // The same file can be chosen again.
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </AddBar>
  );
};
