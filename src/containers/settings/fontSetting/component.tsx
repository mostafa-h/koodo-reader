import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";
import FontUtil, { type FontItem } from "../../../utils/file/fontUtil";
import { getFileNameWithoutExtension } from "../../../utils/format";
import { applyCustomSystemFont } from "../../../utils/reader/launchUtil";
import { Empty, sayChanged } from "../parts";
import { AddFile, Preview, Tile } from "../parts/assets";
import "./fontSetting.css";

const APP = "systemFont";
const BOOK = "fontFamily";

const usesOf = (key: string) => ({
  isInApp: ConfigService.getReaderConfig(APP) === key,
  isInBook: ConfigService.getReaderConfig(BOOK) === key,
});

/** Some text in the font. */
const Sample = ({ font }: { font: FontItem }) => {
  const [url, setUrl] = useState("");
  const family = `ebuck-sample-${font.value}`;

  useEffect(() => {
    let isGone = false;
    let address = "";
    FontUtil.getFontUrl(font.value).then((found) => {
      address = found;
      if (isGone) URL.revokeObjectURL(found);
      else setUrl(found);
    });
    return () => {
      isGone = true;
      if (address) URL.revokeObjectURL(address);
    };
  }, [font.value]);

  return (
    <div className="font-sample" style={{ fontFamily: `"${family}"` }}>
      {url && (
        <style>{`@font-face { font-family: "${family}"; src: url("${url}"); }`}</style>
      )}
      <p className="font-sample__large">Aa 字体 123</p>
      <p>
        The quick brown fox jumps over the lazy dog. 天地玄黄，宇宙洪荒。
      </p>
      <p>{font.label}</p>
    </div>
  );
};

const FontSetting = () => {
  const { t } = useTranslation();
  const [fonts, setFonts] = useState(() => FontUtil.getInstalledFonts());
  const [openKey, setOpenKey] = useState("");
  const isAdding = useRef(false);
  const opened = fonts.find(({ value }) => value === openKey);

  useEffect(() => {
    // Also after a change of what uses them.
    const read = () => setFonts(FontUtil.getInstalledFonts());
    window.addEventListener("font-list-changed", read);
    return () => window.removeEventListener("font-list-changed", read);
  }, []);

  const add = async (file: File) => {
    const type = FontUtil.getFontExtension(file.name);
    const key = FontUtil.normalizeFontName(file.name);
    if (!FontUtil.isValidFontExtension(type)) {
      toast.error(t("Only ttf, otf, woff files are supported"));
      return;
    }
    if (FontUtil.getFontIds().includes(key)) {
      toast.error(t("Font already exists"));
      return;
    }
    if (isAdding.current) return;
    isAdding.current = true;
    try {
      const buffer = await file.arrayBuffer();
      if (!(await FontUtil.isValidFont(buffer))) {
        toast.error(t("Invalid or corrupted font file"));
        return;
      }
      await FontUtil.saveFont(key, buffer, type);
      FontUtil.saveFontMeta(key, {
        label: getFileNameWithoutExtension(file.name),
        value: key,
        type,
      });
      FontUtil.addFontId(key);
      FontUtil.notifyFontListChanged();
      toast.success(t("Font added successfully"));
    } catch (error) {
      console.error("The font could not be added", error);
      toast.error(t("Import failed"));
    } finally {
      isAdding.current = false;
    }
  };

  const putInApp = (key: string) => {
    ConfigService.setReaderConfig(APP, key);
    applyCustomSystemFont();
    FontUtil.notifyFontListChanged();
    sayChanged();
  };

  const putInBook = (key: string) => {
    ConfigService.setReaderConfig(BOOK, key);
    useAppStore.getState().book.renderBookFunc?.();
    FontUtil.notifyFontListChanged();
    sayChanged();
  };

  const remove = async (key: string) => {
    const { isInApp } = usesOf(key);
    try {
      await FontUtil.deleteFont(key);
      FontUtil.deleteFontMeta(key);
      FontUtil.removeFontId(key);
      FontUtil.clearFontReferences(key);
      if (isInApp) applyCustomSystemFont();
      FontUtil.notifyFontListChanged();
      toast.success(t("Deletion successful"));
    } catch (error) {
      console.error("The font could not be deleted", error);
      toast.error(t("Deletion failed"));
    }
  };

  return (
    <>
      {!fonts.length && <Empty>{t("No fonts added yet")}</Empty>}
      {fonts.length > 0 && (
        <div className="setting-tiles">
          {fonts.map(({ value, label, type }) => (
            <Tile
              key={value}
              className="font-setting-item"
              name={label}
              {...usesOf(value)}
              onOpen={() => setOpenKey(value)}
              onDelete={() => remove(value)}
            >
              <span className="font-tile__name">{label}</span>
              <span className="font-tile__type">{type.toUpperCase()}</span>
            </Tile>
          ))}
        </div>
      )}
      <AddFile
        accept=".ttf,.otf,.woff"
        label={t("Import local font")}
        onFile={add}
      />
      {opened && (
        <Preview
          name={opened.label}
          uses={[
            {
              isOn: usesOf(opened.value).isInApp,
              texts: ["Set as app font", "Clear app font"],
              onChange: (isOn) => putInApp(isOn ? opened.value : ""),
            },
            {
              isOn: usesOf(opened.value).isInBook,
              texts: ["Set as book font", "Clear book font"],
              onChange: (isOn) => putInBook(isOn ? opened.value : ""),
            },
          ]}
          onClose={() => setOpenKey("")}
        >
          <Sample font={opened} />
        </Preview>
      )}
    </>
  );
};

export default FontSetting;
