import { useId, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import Button from "../../../components/ui/button";
import {
  DEFAULT_FOLDER,
  getSyncSettings,
  saveSyncSettings,
  type SyncSettings,
} from "../../../utils/sync/syncConfig";
import { resetSyncState } from "../../../utils/sync/syncEngine";
import { WebDavClient } from "../../../utils/sync/webdav";
import { sayError } from "./sayError";

const PROVIDERS = [
  [
    "Koofr",
    "koofr.eu — free 10 GB. Address: https://app.koofr.net/dav/Koofr, password: an app password from Preferences → Password.",
  ],
  [
    "InfiniCLOUD",
    "infini-cloud.net — free 20 GB. Turn on Apps Connection in My Page for the address and password.",
  ],
  [
    "Nextcloud",
    "Address: https://<your server>/remote.php/dav/files/<user>, password: an app password.",
  ],
  [
    "NAS",
    "Synology, QNAP and most home NAS boxes have a WebDAV server you can turn on.",
  ],
];

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
}

const Field = ({ label, onChange, type = "text", ...rest }: FieldProps) => {
  const id = useId();
  return (
    <div className="sync-field">
      <label className="sync-field__label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        className="sync-field__input"
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        {...rest}
      />
    </div>
  );
};

interface Props {
  settings: SyncSettings;
  isSetUp: boolean;
  isSyncing: boolean;
  /** The account works and is stored. */
  onConnected: () => Promise<void>;
}

const AccountForm = ({ settings, isSetUp, isSyncing, onConnected }: Props) => {
  const { t } = useTranslation();
  const [url, setUrl] = useState(settings.url);
  const [username, setUsername] = useState(settings.username);
  const [password, setPassword] = useState(settings.password);
  const [folder, setFolder] = useState(settings.folder);
  const [isOpen, setIsOpen] = useState(!isSetUp);
  const [isTesting, setIsTesting] = useState(false);
  const account = {
    url: url.trim(),
    username: username.trim(),
    password: password.trim(),
  };
  const isReady =
    !!account.url &&
    !!account.username &&
    !!account.password &&
    !isTesting &&
    !isSyncing;

  /** Whether the server lets us in. */
  const test = async (): Promise<boolean> => {
    setIsTesting(true);
    try {
      await new WebDavClient(account).test();
      return true;
    } catch (error) {
      sayError(error);
      return false;
    } finally {
      setIsTesting(false);
    }
  };

  const connect = async () => {
    if (!(await test())) return;
    const old = getSyncSettings();
    const next = {
      ...old,
      ...account,
      folder: folder.trim().replace(/^\/+|\/+$/g, "") || DEFAULT_FOLDER,
      lastStatus: undefined,
    };
    setFolder(next.folder);
    if (
      old.url !== next.url ||
      old.username !== next.username ||
      old.folder !== next.folder
    )
      await resetSyncState();
    saveSyncSettings(next);
    await onConnected();
  };

  return (
    <details
      className="sync-account"
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
    >
      <summary className="setting-dialog-new-title sync-account__summary">
        {isSetUp ? t("Change account") : t("Connect a WebDAV storage")}
      </summary>
      <div className="sync-form">
        <Field
          label={t("WebDAV address")}
          placeholder="https://example.com/dav"
          value={url}
          onChange={setUrl}
        />
        <div className="sync-form__pair">
          <Field
            label={t("Username")}
            autoComplete="off"
            value={username}
            onChange={setUsername}
          />
          <Field
            label={t("Password")}
            type="password"
            autoComplete="off"
            value={password}
            onChange={setPassword}
          />
        </div>
        <Field label={t("Folder")} value={folder} onChange={setFolder} />
        <div className="sync-form__actions">
          <Button
            variant="secondary"
            disabled={!isReady}
            onClick={async () => {
              if (await test()) toast.success(t("Connected to the server"));
            }}
          >
            {t("Test connection")}
          </Button>
          <Button disabled={!isReady} onClick={connect}>
            {isSetUp ? t("Save and sync") : t("Connect and sync")}
          </Button>
        </div>
        <p className="sync-note">
          {t(
            "Use the same address, username and folder on every device. The password is stored only on this device."
          )}
        </p>
        <div className="sync-providers">
          <div className="sync-providers__title">
            {t("Where to get WebDAV storage")}
          </div>
          <ul>
            {PROVIDERS.map(([name, text]) => (
              <li key={name}>
                <strong>{name}</strong> —{" "}
                {String(t(text, { nsSeparator: false }))}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </details>
  );
};

export default AccountForm;
