import { useEffect, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import SwitchRow from "../../../components/readerSettings/switchRow";
import Button from "../../../components/ui/button";
import { backup } from "../../../utils/file/backup";
import { restore } from "../../../utils/file/restore";
import { useAppStore } from "../../../store/useAppStore";
import {
  DEFAULT_FOLDER,
  clearSyncAccount,
  getSyncSettings,
  isSyncConfigured,
  onSyncSettingsChange,
  saveSyncSettings,
  updateSyncSettings,
} from "../../../utils/sync/syncConfig";
import { WebDavClient } from "../../../utils/sync/webdav";
import { resetSyncState } from "../../../utils/sync/syncEngine";
import { syncNow } from "../../../utils/sync/appSync";
import "./syncSetting.css";

const PROVIDERS = [
  { name: "Koofr", hint: "koofr.eu — free 10 GB. Address: https://app.koofr.net/dav/Koofr, password: an app password from Preferences → Password." },
  { name: "InfiniCLOUD", hint: "infini-cloud.net — free 20 GB. Turn on Apps Connection in My Page for the address and password." },
  { name: "Nextcloud", hint: "Address: https://<your server>/remote.php/dav/files/<user>, password: an app password." },
  { name: "NAS", hint: "Synology, QNAP and most home NAS boxes have a WebDAV server you can turn on." },
];

const formatTime = (time: number) =>
  new Date(time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const SyncSetting = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);
  const [settings, setSettings] = useState(getSyncSettings);
  const configured = isSyncConfigured(settings);
  const [form, setForm] = useState(() => ({
    url: settings.url,
    username: settings.username,
    password: settings.password,
    folder: settings.folder || DEFAULT_FOLDER,
  }));
  const [busy, setBusy] = useState<"" | "test" | "save" | "sync">("");

  useEffect(() => onSyncSettingsChange(() => setSettings(getSyncSettings())), []);

  const formReady = form.url.trim() && form.username.trim() && form.password;
  const account = () => ({
    url: form.url.trim(),
    username: form.username.trim(),
    password: form.password,
  });
  const folder = () => form.folder.trim().replace(/^\/+|\/+$/g, "") || DEFAULT_FOLDER;

  const testConnection = async () => {
    setBusy("test");
    try {
      await new WebDavClient(account()).test();
      toast.success(t("Connected to the server"));
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? t(error.message) : String(error));
      return false;
    } finally {
      setBusy("");
    }
  };

  const connect = async () => {
    if (!(await testConnection())) return;
    setBusy("save");
    const previous = getSyncSettings();
    const changedTarget =
      previous.url !== form.url.trim() || previous.username !== form.username.trim() || previous.folder !== folder();
    if (changedTarget) await resetSyncState();
    saveSyncSettings({ ...previous, ...account(), folder: folder(), lastStatus: undefined });
    setBusy("");
    await runSyncNow();
  };

  const runSyncNow = async () => {
    setBusy("sync");
    try {
      const result = await syncNow();
      toast.success(
        t("Sync finished") +
          (result.downloaded ? ` · ${t("Received")} ${result.downloaded}` : "") +
          (result.uploaded ? ` · ${t("Sent")} ${result.uploaded}` : "")
      );
    } catch (error) {
      toast.error(error instanceof Error ? t(error.message) : String(error));
    } finally {
      setBusy("");
    }
  };

  const turnOff = async () => {
    clearSyncAccount();
    await resetSyncState();
    setForm((f) => ({ ...f, password: "" }));
    toast.success(t("Sync turned off on this device"));
  };

  const handleBackup = async () => {
    const result = await backup("local");
    toast.dismiss("backup");
    if (result === "cancel") return;
    if (result === "success") toast.success(t("Execute successful"));
    else toast.error(t("Backup failed"));
  };
  const handleRestore = async () => {
    const result = await restore("local");
    toast.dismiss("backup");
    if (result === "cancel") return;
    if (result === "success") {
      toast.success(t("Execute successful"));
      handleFetchBooks();
      setTimeout(() => navigate("/manager/home"), 1500);
    } else {
      toast.error(t("Restore failed"));
    }
  };

  const status = settings.lastStatus;
  const field = (key: keyof typeof form, label: string, type = "text", placeholder = "") => (
    <label className="sync-field">
      <span className="sync-field__label">{t(label)}</span>
      <input
        className="sync-field__input"
        type={type}
        value={form[key]}
        placeholder={placeholder}
        autoComplete={type === "password" ? "current-password" : "off"}
        spellCheck={false}
        onChange={(event) => setForm((f) => ({ ...f, [key]: event.target.value }))}
      />
    </label>
  );

  return (
    <>
      <div className="setting-dialog-new-title sync-heading">
        <Trans>Sync between devices</Trans>
        {configured && <span className="sync-pill">{t("On")}</span>}
      </div>
      <p className="setting-option-subtitle">
        {t(
          "Keeps reading progress, notes, highlights, bookmarks, shelves, favourites, Wishlist, Read list and reading time the same on all your devices, through a WebDAV storage you choose. Book files are not synced: add them on each device."
        )}
      </p>

      {configured && (
        <div className="sync-card">
          <div className="sync-card__row">
            <div className="sync-card__text">
              <div className="sync-card__title">{settings.url}</div>
              <div className="sync-card__meta">
                {settings.username} · {settings.folder} · {t("This device")}: {settings.deviceName}
              </div>
              <div className={"sync-card__status" + (status && !status.ok ? " is-error" : "")} role="status">
                {!status
                  ? t("Not synced yet")
                  : status.ok
                  ? `${t("Last synced")}: ${formatTime(status.time)}`
                  : `${t("Last sync failed")} (${formatTime(status.time)}): ${t(status.message || "")}`}
              </div>
            </div>
            <Button icon="cloud" onClick={runSyncNow} disabled={!!busy}>
              {busy === "sync" ? t("Syncing…") : t("Sync now")}
            </Button>
          </div>
        </div>
      )}

      {configured && (
        <SwitchRow
          variant="setting"
          title={t("Sync automatically when the app opens and after reading")}
          isEnabled={settings.autoSync}
          onClick={() => updateSyncSettings({ autoSync: !settings.autoSync })}
        />
      )}
      {configured && (
        <label className="setting-dialog-new-title">
          <span>{t("Device name")}</span>
          <input
            className="sync-field__input sync-field__input--inline"
            value={settings.deviceName}
            onChange={(event) => updateSyncSettings({ deviceName: event.target.value })}
          />
        </label>
      )}

      <details className="sync-account" open={!configured}>
        <summary className="setting-dialog-new-title sync-account__summary">
          {configured ? t("Change account") : t("Connect a WebDAV storage")}
        </summary>
        <div className="sync-form">
          {field("url", "WebDAV address", "url", "https://example.com/dav")}
          <div className="sync-form__pair">
            {field("username", "Username")}
            {field("password", "Password", "password")}
          </div>
          {field("folder", "Folder", "text", DEFAULT_FOLDER)}
          <div className="sync-form__actions">
            <Button variant="secondary" onClick={testConnection} disabled={!formReady || !!busy}>
              {busy === "test" ? t("Testing connection...") : t("Test connection")}
            </Button>
            <Button onClick={connect} disabled={!formReady || !!busy}>
              {configured ? t("Save and sync") : t("Connect and sync")}
            </Button>
          </div>
          <p className="sync-note">
            {t(
              "Use the same address, username and folder on every device. The password is stored only on this device."
            )}
          </p>
          <div className="sync-providers">
            <div className="sync-providers__title">{t("Where to get WebDAV storage")}</div>
            <ul>
              {PROVIDERS.map((p) => (
                <li key={p.name}>
                  <strong>{p.name}</strong> — {t(p.hint)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </details>

      {configured && (
        <div className="setting-dialog-new-title">
          <span>{t("Stop syncing on this device")}</span>
          <Button variant="quiet" onClick={turnOff} disabled={!!busy}>
            {t("Turn off")}
          </Button>
        </div>
      )}

      <div className="setting-dialog-new-title sync-heading sync-heading--section">
        <Trans>Backup</Trans>
      </div>
      <p className="setting-option-subtitle">
        {t("Saves the whole library, books included, to one file you can keep or move to another device.")}
      </p>
      <div className="setting-dialog-new-title">
        <span>{t("Back up to a file")}</span>
        <Button variant="secondary" onClick={handleBackup}>
          {t("Back up")}
        </Button>
      </div>
      <div className="setting-dialog-new-title">
        <span>{t("Restore from a backup file")}</span>
        <Button variant="secondary" onClick={handleRestore}>
          {t("Restore")}
        </Button>
      </div>
    </>
  );
};

export default SyncSetting;
