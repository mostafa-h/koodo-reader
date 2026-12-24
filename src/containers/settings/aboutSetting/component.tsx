import { useTranslation } from "react-i18next";
import packageJson from "../../../../package.json";
import { SOURCE_URL } from "../../../constants/brand";
import { openExternalUrl } from "../../../utils/desktop/links";
import { Row, SmallButton } from "../parts";

const LINKS = [
  { title: "Source code", url: SOURCE_URL },
  {
    title: "Koodo Reader (original project)",
    url: "https://github.com/koodo-reader/koodo-reader",
  },
  { title: "Licence", url: `${SOURCE_URL}/blob/HEAD/LICENSE` },
];

const AboutSetting = () => {
  const { t } = useTranslation();
  return (
    <>
      <Row
        title={t("Current version")}
        hint={t(
          "ebuck readeer is based on Koodo Reader and, like it, is free software under the GNU AGPL 3.0 licence."
        )}
      >
        <span>{packageJson.version}</span>
      </Row>
      {LINKS.map(({ title, url }) => (
        <Row key={title} title={t(title)}>
          <SmallButton onClick={() => openExternalUrl(url)}>
            {t("Visit")}
          </SmallButton>
        </Row>
      ))}
    </>
  );
};

export default AboutSetting;
