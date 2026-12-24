/** What the pages of the settings are made of. */
import {
  Fragment,
  useId,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import SwitchRow from "../../../components/readerSettings/switchRow";
import i18n from "../../../i18n";
import { ConfigService } from "../../../utils/core";
import type { SwitchSetting } from "../switches";
// The fields of its forms are those of the dialogs.
import "../../../components/ui/modal/modal.css";
import "./settings.css";

export const sayChanged = () => {
  toast.success(i18n.t("Change successful"));
};

export const Hint = ({ children }: { children?: ReactNode }) =>
  children ? <p className="setting-option-subtitle">{children}</p> : null;

interface RowProps {
  title: ReactNode;
  /** Smaller, behind the title. */
  note?: ReactNode;
  hint?: ReactNode;
  /** The control at the right. */
  children?: ReactNode;
}

export const Row = ({ title, note, hint, children }: RowProps) => (
  <>
    <div className="setting-dialog-new-title">
      <span className="setting-row__title">
        <span>{title}</span>
        {note && <small>{note}</small>}
      </span>
      {children}
    </div>
    <Hint>{hint}</Hint>
  </>
);

export interface Choice {
  value: string;
  label: string;
}

interface SelectRowProps {
  title: string;
  hint?: string;
  value: string;
  choices: Choice[];
  onChange: (value: string) => void;
  /** Between the title and the select. */
  children?: ReactNode;
}

export const SelectRow = ({
  title,
  hint,
  value,
  choices,
  onChange,
  children,
}: SelectRowProps) => {
  const id = useId();
  return (
    <>
      <div className="setting-dialog-new-title">
        <span className="setting-row__title">
          <label htmlFor={id}>{title}</label>
          {children}
        </span>
        <select
          id={id}
          className="setting-select"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          {choices.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      </div>
      <Hint>{hint}</Hint>
    </>
  );
};

interface SmallButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isMain?: boolean;
  isSmall?: boolean;
}

export const SmallButton = ({
  isMain,
  isSmall,
  ...rest
}: SmallButtonProps) => (
  <button
    type="button"
    className={
      "change-location-button" +
      (isMain ? " is-main" : "") +
      (isSmall ? " is-small" : "")
    }
    {...rest}
  />
);

/** Switches that are only stored. */
export const Switches = ({ list }: { list: SwitchSetting[] }) => {
  const { t } = useTranslation();
  const [, setChanges] = useState(0);

  return list
    .filter(({ isShown }) => !isShown || isShown())
    .map(({ title, hint, name, isOn }) => {
      const on = isOn ? isOn() : ConfigService.getReaderConfig(name) === "yes";
      return (
        <Fragment key={name}>
          <SwitchRow
            variant="setting"
            title={t(title)}
            isEnabled={on}
            onClick={() => {
              ConfigService.setReaderConfig(name, on ? "no" : "yes");
              setChanges((count) => count + 1);
              sayChanged();
            }}
          />
          <Hint>{hint && t(hint)}</Hint>
        </Fragment>
      );
    });
};

export const SectionTitle = ({ children }: { children: ReactNode }) => (
  <h3 className="setting-section-title">{children}</h3>
);

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="setting-empty">{children}</p>
);

/** Buttons that stay at the bottom of the window. */
export const AddBar = ({ children }: { children: ReactNode }) => (
  <div className="setting-dialog-new-plugin">{children}</div>
);
