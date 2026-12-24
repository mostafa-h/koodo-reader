import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import SwitchRow from "../../../components/readerSettings/switchRow";
import Icon, { type IconName } from "../../../components/ui/icon";
import { ConfigService } from "../../../utils/core";
import {
  changeGlass,
  glassSupport,
  isGlassOn,
} from "../../../utils/desktop/glass";
import FontUtil from "../../../utils/file/fontUtil";
import {
  applyCustomSystemCSS,
  applyCustomSystemFont,
} from "../../../utils/reader/launchUtil";
import { reloadManager } from "../../../utils/storage/libraryData";
import { Hint, Row, sayChanged, SelectRow, Switches, type Choice } from "../parts";
import { appearanceSwitches } from "../switches";
import ThemeColor from "./themeColor";
import "./appearanceSetting.css";

const BUILT_IN_FONT = "Built-in font";

const SystemFont = () => {
  const { t } = useTranslation();
  const [fonts, setFonts] = useState<Choice[]>([]);
  const [font, setFont] = useState("");

  useEffect(() => {
    let isGone = false;
    const read = async () => {
      setFont(ConfigService.getReaderConfig("systemFont") || BUILT_IN_FONT);
      const list = await FontUtil.getMergedFontOptions();
      if (!isGone) setFonts(list);
    };
    read();
    window.addEventListener("font-list-changed", read);
    return () => {
      isGone = true;
      window.removeEventListener("font-list-changed", read);
    };
  }, []);

  const choices = fonts.map(({ value, label }) => ({
    value,
    label: String(t(label, { nsSeparator: false })),
  }));
  // Fonts of the computer may not be listed.
  if (font && !fonts.some(({ value }) => value === font))
    choices.push({ value: font, label: font.replace(/"/g, "") });

  return (
    <SelectRow
      title={t("System font")}
      value={font}
      choices={choices}
      onChange={(value) => {
        setFont(value);
        ConfigService.setReaderConfig(
          "systemFont",
          value === BUILT_IN_FONT ? "" : value
        );
        applyCustomSystemFont();
      }}
    />
  );
};

const SKINS: { value: string; label: string; icon: IconName }[] = [
  { value: "system", label: "Follow OS", icon: "half-circle" },
  { value: "light", label: "Light mode", icon: "sun" },
  { value: "night", label: "Night mode", icon: "moon" },
];

const chooseSkin = (skin: string) => {
  const isNight =
    skin === "night" ||
    (skin === "system" && ConfigService.getReaderConfig("isOSNight") === "yes");
  ConfigService.setReaderConfig("appSkin", skin);
  ConfigService.setReaderConfig(
    "backgroundColor",
    isNight ? "rgba(44,47,49,1)" : "rgba(255,255,255,1)"
  );
  ConfigService.setReaderConfig(
    "textColor",
    isNight ? "rgba(255,255,255,1)" : "rgba(0,0,0,1)"
  );
  reloadManager();
};

const Skin = () => {
  const { t } = useTranslation();
  const skin = ConfigService.getReaderConfig("appSkin") || "system";
  return (
    <>
      <Row title={t("Appearance")} />
      <div
        className="setting-below-row setting-pills"
        role="group"
        aria-label={t("Appearance")}
      >
        {SKINS.map(({ value, label, icon }) => (
          <button
            key={value}
            type="button"
            className={
              "skin-setting-item" + (value === skin ? " active-skin-item" : "")
            }
            aria-pressed={value === skin}
            onClick={() => chooseSkin(value)}
          >
            <Icon name={icon} size={16} />
            {t(label)}
          </button>
        ))}
      </div>
    </>
  );
};

const Glass = () => {
  const { t } = useTranslation();
  const support = glassSupport();
  if (support === "none") return null;
  const isOn = isGlassOn();
  return (
    <>
      <SwitchRow
        variant="setting"
        title={t("Frosted glass window")}
        isEnabled={isOn}
        onClick={() => changeGlass(!isOn)}
      />
      <Hint>
        {t(
          "Your desktop shows softly through the sidebar and the library. Book pages stay solid."
        )}
        {support === "slow" &&
          " " +
            t("On this version of Windows, moving the window can feel slower.")}
      </Hint>
    </>
  );
};

const storedCss = (): string =>
  ConfigService.getReaderConfig("customSystemCSS") || "";

const OwnStyle = () => {
  const { t } = useTranslation();
  const [isOn, setIsOn] = useState(
    ConfigService.getReaderConfig("isCustomSystemCSS") === "yes"
  );
  const [css, setCss] = useState(storedCss);
  const apply = () => {
    applyCustomSystemCSS();
    sayChanged();
  };
  return (
    <>
      <SwitchRow
        variant="setting"
        title={t("Custom app style")}
        isEnabled={isOn}
        onClick={() => {
          ConfigService.setReaderConfig(
            "isCustomSystemCSS",
            isOn ? "no" : "yes"
          );
          setIsOn(!isOn);
          if (storedCss()) apply();
        }}
      />
      <Hint>
        {t("Customize the appearance of the entire application with CSS")}
      </Hint>
      {isOn && (
        <div className="setting-below-row ui-field">
          <textarea
            aria-label={t("Custom app style")}
            placeholder={`/* ${t("Enter custom CSS here")} */`}
            spellCheck={false}
            rows={8}
            value={css}
            onChange={(event) => setCss(event.target.value)}
            onBlur={() => {
              if (css === storedCss()) return;
              ConfigService.setReaderConfig("customSystemCSS", css);
              apply();
            }}
          />
        </div>
      )}
    </>
  );
};

const AppearanceSetting = () => (
  <>
    <Switches list={appearanceSwitches} />
    <SystemFont />
    <ThemeColor />
    <Skin />
    <Glass />
    <OwnStyle />
  </>
);

export default AppearanceSetting;
