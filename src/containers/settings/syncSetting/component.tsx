import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import SwitchRow from "../../../components/readerSettings/switchRow";
import Button from "../../../components/ui/button";
import { useAppStore } from "../../../store/useAppStore";
import { backup } from "../../../utils/file/backup";
import { restore } from "../../../utils/file/restore";
import { syncNow } from "../../../utils/sync/appSync";
import {
  clearSyncAccount,
  getSyncSettings,
  isSyncConfigured,
  onSyncSettingsChange,
  updateSyncSettings,
  type SyncSettings,
} from "../../../utils/sync/syncConfig";
import { resetSyncState } from "../../../utils/sync/syncEngine";
import { Hint, Row, SmallButton } from "../parts";
import AccountForm from "./accountForm";
import { sayError } from "./sayError";
import "./syncSetting.css";
import { getShownDateLocale } from "../../../utils/dateLocale";

/** The settings of sync as they are stored now, also when others change them. */
const useSyncSettings = (): SyncSettings => {
  const [settings, setSettings] = useState(getSyncSettings);
  useEffect(
    () => onSyncSettingsChange(() => setSettings(getSyncSettings())),
    []
  );
  return settings;
};

const Status = ({ settings }: { settings: SyncSettings }) => {
  const { t } = useTranslation();
  const last = settings.lastStatus;
  const time = last && new Date(last.time).toLocaleString(getShownDateLocale());
  const isError = !!last && !last.ok;
  let text = t("Not synced yet");
  if (last)
    text = last.ok
      ? `${t("Last synced")}: ${time}`
      : `${t("Last sync failed")} (${time}): ${t(last.message || "", { nsSeparator: false })}`;
  return (
    <div
      className={"sync-card__status" + (isError ? " is-error" : "")}
      role="status"
    >
      {text}
    </div>
  );
};

const DeviceName = ({ name }: { name: string }) => {
  const { t } = useTranslation();
  const [text, setText] = useState(name);
  useEffect(() => setText(name), [name]);
  return (
    <Row title={t("Device name")}>
      <input
        type="text"
        className="sync-field__input sync-field__input--inline"
        aria-label={t("Device name")}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => {
          const deviceName = text.trim();
          if (deviceName && deviceName !== name)
            updateSyncSettings({ deviceName });
          else setText(name);
        }}
      />
    </Row>
  );
};

const Backup = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handleFetchBooks = useAppStore((s) => s.handleFetchBooks);

  const run = async (
    work: () => Promise<"success" | "failed" | "cancel">,
    failure: string
  ) => {
    const result = await work();
    toast.dismiss("backup");
    if (result === "success") toast.success(t("Execute successful"));
    if (result === "failed") toast.error(t(failure));
    return result;
  };

  return (
    <>
      <div className="setting-dialog-new-title sync-heading sync-heading--section">
        {t("Backup")}
      </div>
      <Hint>
        {t(
          "Saves the whole library, books included, to one file you can keep or move to another device."
        )}
      </Hint>
      <Row title={t("Back up to a file")}>
        <SmallButton onClick={() => run(backup, "Backup failed")}>
          {t("Back up")}
        </SmallButton>
      </Row>
      <Row title={t("Restore from a backup file")}>
        <SmallButton
          onClick={async () => {
            const result = await run(restore, "Restore failed");
            // One that failed may have brought back a part.
            if (result !== "cancel") handleFetchBooks();
            if (result === "success")
              setTimeout(() => navigate("/manager/home"), 1500);
          }}
        >
          {t("Restore")}
        </SmallButton>
      </Row>
    </>
  );
};

const SyncSetting = () => {
  const { t } = useTranslation();
  const settings = useSyncSettings();
  const [isSyncing, setIsSyncing] = useState(false);
  const isSetUp = isSyncConfigured(settings);

  const sync = async () => {
    setIsSyncing(true);
    try {
      const { downloaded, uploaded } = await syncNow();
      toast.success(
        [
          t("Sync finished"),
          downloaded && `${t("Received")} ${downloaded}`,
          uploaded && `${t("Sent")} ${uploaded}`,
        ]
          .filter(Boolean)
          .join(" · ")
      );
    } catch (error) {
      sayError(error);
    } finally {
      setIsSyncing(false);
    }
  };

  const turnOff = async () => {
    clearSyncAccount();
    await resetSyncState();
    toast.success(t("Sync turned off on this device"));
  };

  return (
    <>
      <div className="setting-dialog-new-title sync-heading">
        {t("Sync between devices")}
        {isSetUp && <span className="sync-pill">{t("On")}</span>}
      </div>
      <Hint>
        {t(
          "Keeps reading progress, notes, highlights, bookmarks, shelves, favourites, Wishlist, Read list and reading time the same on all your devices, through a WebDAV storage you choose. Book files are not synced: add them on each device.",
          { nsSeparator: false }
        )}
      </Hint>
      {isSetUp && (
        <>
          <div className="sync-card">
            <div className="sync-card__row">
              <div className="sync-card__text">
                <div className="sync-card__title">{settings.url}</div>
                <div className="sync-card__meta">
                  {settings.username} · {settings.folder} · {t("This device")}:{" "}
                  {settings.deviceName}
                </div>
                <Status settings={settings} />
              </div>
              <Button size="sm" disabled={isSyncing} onClick={sync}>
                {isSyncing ? t("Syncing…") : t("Sync now")}
              </Button>
            </div>
          </div>
          <SwitchRow
            variant="setting"
            title={t("Sync automatically when the app opens and after reading")}
            isEnabled={settings.autoSync}
            onClick={() => updateSyncSettings({ autoSync: !settings.autoSync })}
          />
          <DeviceName name={settings.deviceName} />
        </>
      )}
      <AccountForm
        // Turning sync off empties it.
        key={isSetUp ? "change" : "connect"}
        settings={settings}
        isSetUp={isSetUp}
        isSyncing={isSyncing}
        onConnected={sync}
      />
      {isSetUp && (
        <Row title={t("Stop syncing on this device")}>
          <SmallButton disabled={isSyncing} onClick={turnOff}>
            {t("Turn off")}
          </SmallButton>
        </Row>
      )}
      <Backup />
    </>
  );
};

export default SyncSetting;
