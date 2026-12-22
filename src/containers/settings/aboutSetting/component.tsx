import { Trans, useTranslation } from "react-i18next";
import { isElectron } from "react-device-detect";
import packageJson from "../../../../package.json";
import { openExternalUrl } from "../../../utils/common";

declare var window: any;

const SOURCE_URL = "https://github.com/mostafa-h/koodo-reader";
const UPSTREAM_URL = "https://github.com/koodo-reader/koodo-reader";

const LinkRow = ({ label, url }: { label: string; url: string }) => {
  const { t } = useTranslation();
  return (
  <div className="setting-dialog-new-title">
    {t(label)}
    <span className="change-location-button" onClick={() => openExternalUrl(url)}>
      <Trans>Visit</Trans>
    </span>
  </div>
  );
};

const AboutSetting = () => {
  const { t } = useTranslation();
  return (
    <>
      <div className="setting-dialog-new-title">
        <Trans>Current version</Trans>
        <span>{packageJson.version}</span>
      </div>
      <p className="setting-option-subtitle">
        {t(
          "ebuck readeer is based on Koodo Reader and, like it, is free software under the GNU AGPL 3.0 licence."
        )}
      </p>
      <LinkRow label="Source code" url={SOURCE_URL} />
      <LinkRow label="Koodo Reader (original project)" url={UPSTREAM_URL} />
      <LinkRow label="Licence" url={SOURCE_URL + "/blob/HEAD/LICENSE"} />

      {isElectron && (
        <div className="setting-dialog-new-title">
          <Trans>Get debug logs</Trans>
          <span
            className="change-location-button"
            onClick={() => window.electronAPI.invoke("get-debug-logs", "ping")}
          >
            <Trans>Locate</Trans>
          </span>
        </div>
      )}
      {isElectron && (
        <div className="setting-dialog-new-title">
          <Trans>Open console</Trans>
          <span
            className="change-location-button"
            onClick={() => window.electronAPI.invoke("open-console", "ping")}
          >
            <Trans>View</Trans>
          </span>
        </div>
      )}
    </>
  );
};

export default AboutSetting;
