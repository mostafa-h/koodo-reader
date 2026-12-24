import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import Icon from "../../../components/ui/icon";
import {
  SHORTCUTS,
  type KeyBinding,
  type ShortcutAction,
} from "../../../constants/shortcuts";
import { useLatest } from "../../../utils/hooks/useLatest";
import {
  describeBinding,
  findAction,
  isSameBinding,
  readShortcuts,
  resetShortcuts,
  saveShortcuts,
  toBinding,
} from "../../../utils/reader/shortcuts";
import { Row, sayChanged, SmallButton } from "../parts";
import "./shortcutSetting.css";

/** The chip that waits for a key: `index` is its place, or that of a new one. */
interface Waiting {
  action: ShortcutAction;
  index: number;
}

const swallow = (event: Event) => {
  event.preventDefault();
  event.stopImmediatePropagation();
};

/** While something waits, the next key goes to `onKey` and to nothing else. */
const useNextKey = (
  isWaiting: boolean,
  onKey: (event: KeyboardEvent) => void
) => {
  const onKeyRef = useLatest(onKey);
  useEffect(() => {
    if (!isWaiting) return;
    const handleKey = (event: KeyboardEvent) => {
      swallow(event);
      // Letting go of the space bar would press the button in focus.
      window.addEventListener("keyup", swallow, { capture: true, once: true });
      onKeyRef.current(event);
    };
    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, [isWaiting, onKeyRef]);
};

interface ChipProps {
  /** None for a new chip. */
  binding?: KeyBinding;
  isWaiting: boolean;
  onClick?: () => void;
  onRemove?: () => void;
}

const Chip = ({ binding, isWaiting, onClick, onRemove }: ChipProps) => {
  const { t } = useTranslation();
  const keys = binding ? describeBinding(binding) : "";
  return (
    <span className={"shortcut-chip" + (isWaiting ? " is-waiting" : "")}>
      <button type="button" className="shortcut-chip-keys" onClick={onClick}>
        {isWaiting ? t("Press shortcut keys...") : keys}
      </button>
      {!isWaiting && (
        <button
          type="button"
          className="shortcut-chip-remove"
          aria-label={`${t("Delete")}: ${keys}`}
          onClick={onRemove}
        >
          <Icon name="close" size={14} />
        </button>
      )}
    </span>
  );
};

const ShortcutSetting = () => {
  const { t } = useTranslation();
  const [shortcuts, setShortcuts] = useState(readShortcuts);
  const [waiting, setWaiting] = useState<Waiting | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const save = (action: ShortcutAction, bindings: KeyBinding[]) => {
    const next = { ...shortcuts, [action]: bindings };
    setShortcuts(next);
    saveShortcuts(next);
    sayChanged();
  };

  useNextKey(!!waiting, (event) => {
    if (!waiting) return;
    if (event.key === "Escape") {
      setWaiting(null);
      return;
    }
    const binding = toBinding(event);
    if (!binding) return;
    const { action, index } = waiting;
    const old = shortcuts[action][index];
    if (old && isSameBinding(old, binding)) {
      setWaiting(null);
      return;
    }
    if (findAction(shortcuts, binding)) {
      toast.error(t("Shortcut conflict"));
      return;
    }
    const bindings = [...shortcuts[action]];
    bindings[index] = binding;
    save(action, bindings);
    setWaiting(null);
  });

  return (
    <div ref={listRef}>
      {SHORTCUTS.map(({ action, title, hint }) => {
        const bindings = shortcuts[action];
        const waits = (index: number) =>
          waiting?.action === action && waiting.index === index;
        return (
          <div key={action} className="shortcut-setting-row" data-action={action}>
            <Row title={t(title)} note={t(hint)}>
              <SmallButton
                aria-label={`${t("Customize")}: ${t(title)}`}
                onClick={() => setWaiting({ action, index: bindings.length })}
              >
                {t("Customize")}
              </SmallButton>
            </Row>
            <div className="shortcut-chips" aria-live="polite">
              {bindings.map((binding, index) => (
                <Chip
                  key={index}
                  binding={binding}
                  isWaiting={waits(index)}
                  onClick={() => setWaiting({ action, index })}
                  onRemove={() => {
                    setWaiting(null);
                    save(
                      action,
                      bindings.filter((other) => other !== binding)
                    );
                    listRef.current
                      ?.querySelector<HTMLElement>(
                        `[data-action="${action}"] .change-location-button`
                      )
                      ?.focus();
                  }}
                />
              ))}
              {waits(bindings.length) && <Chip isWaiting />}
            </div>
          </div>
        );
      })}
      <Row title={t("Reset shortcuts to default")}>
        <SmallButton
          onClick={() => {
            setWaiting(null);
            setShortcuts(resetShortcuts());
            toast.success(t("Reset successful"));
          }}
        >
          {t("Reset")}
        </SmallButton>
      </Row>
    </div>
  );
};

export default ShortcutSetting;
