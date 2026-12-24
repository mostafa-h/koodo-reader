import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";
import BackgroundUtil, {
  type BackgroundMeta,
} from "../../../utils/file/backgroundUtil";
import { blobToDataUrl } from "../../../utils/file/dataUrl";
import { applyAppBackgroundImage } from "../../../utils/reader/launchUtil";
import { Empty, sayChanged } from "../parts";
import { AddFile, Preview, Tile, type Use } from "../parts/assets";
import "./backgroundSetting.css";

const APP = "appBackgroundImage";
const BOOK = "readerBackgroundImage";

interface Picture extends BackgroundMeta {
  url: string;
}

const loadPictures = (): Promise<Picture[]> => {
  return Promise.all(
    BackgroundUtil.getImageIds().map(async (id) => {
      const meta = BackgroundUtil.getImageMeta(id);
      const url = await BackgroundUtil.loadImage(id, meta?.extension);
      return { name: id, extension: "", ...meta, id, url };
    })
  );
};

const useOf = (id: string): Use => ({
  isInApp: ConfigService.getReaderConfig(APP) === id,
  isInBook: ConfigService.getReaderConfig(BOOK) === id,
});

/** Pictures of earlier versions may not have their colours yet. */
const findColors = async (picture: Picture) => {
  const { id, url } = picture;
  const meta = BackgroundUtil.getImageMeta(id);
  if (meta && !BackgroundUtil.lacksColors(meta)) return meta;
  const colors = await BackgroundUtil.analyzeImageColors(url);
  // It may be gone by now.
  if (!BackgroundUtil.getImageIds().includes(id)) return null;
  BackgroundUtil.saveImageMeta(id, {
    name: picture.name,
    extension: picture.extension,
    ...colors,
  });
  return colors;
};

const BackgroundSetting = () => {
  const { t } = useTranslation();
  const handleReaderBackgroundImage = useAppStore(
    (s) => s.handleReaderBackgroundImage
  );
  const [pictures, setPictures] = useState<Picture[] | null>(null);
  const [openId, setOpenId] = useState("");
  const [, setChanges] = useState(0);
  const opened = pictures?.find(({ id }) => id === openId);

  const reload = async () => setPictures(await loadPictures());
  useEffect(() => {
    reload();
  }, []);

  const add = async (file: File) => {
    try {
      const url = await blobToDataUrl(file);
      const id = String(Date.now());
      const { extension } = BackgroundUtil.convertDataUrl(url);
      const colors = await BackgroundUtil.analyzeImageColors(url);
      await BackgroundUtil.saveImage(id, url);
      BackgroundUtil.saveImageMeta(id, {
        name: file.name,
        extension,
        ...colors,
      });
      BackgroundUtil.addImageId(id);
      await reload();
      toast.success(t("Import successful"));
    } catch (error) {
      console.error("The picture could not be added", error);
      toast.error(t("Import failed"));
    }
  };

  const putInApp = (id: string) => {
    ConfigService.setReaderConfig(APP, id);
    applyAppBackgroundImage();
    setChanges((count) => count + 1);
  };

  const putInBook = async (picture: Picture | null) => {
    const colors = picture && (await findColors(picture));
    if (picture && !colors) return;
    const id = picture?.id ?? "";
    ConfigService.setReaderConfig(BOOK, id);
    ConfigService.setReaderConfig("textColor", colors?.textColor ?? "");
    ConfigService.setReaderConfig(
      "backgroundColor",
      colors?.backgroundColor ?? ""
    );
    handleReaderBackgroundImage(id);
    setChanges((count) => count + 1);
    sayChanged();
  };

  const remove = async (id: string) => {
    try {
      const { isInApp, isInBook } = useOf(id);
      await BackgroundUtil.deleteImage(id);
      BackgroundUtil.deleteImageMeta(id);
      BackgroundUtil.removeImageId(id);
      if (isInApp) putInApp("");
      if (isInBook) {
        ConfigService.setReaderConfig(BOOK, "");
        handleReaderBackgroundImage("");
      }
      await reload();
      toast.success(t("Deletion successful"));
    } catch (error) {
      console.error("The picture could not be deleted", error);
      toast.error(t("Deletion failed"));
    }
  };

  return (
    <>
      {!pictures && <Empty>{t("Loading...")}</Empty>}
      {pictures?.length === 0 && (
        <Empty>{t("No background images added yet")}</Empty>
      )}
      {!!pictures?.length && (
        <div className="setting-tiles">
          {pictures.map(({ id, name, url }) => (
            <Tile
              key={id}
              className="background-setting-item"
              name={name}
              use={useOf(id)}
              onOpen={() => setOpenId(id)}
              onDelete={() => remove(id)}
            >
              {url && <img src={url} alt="" />}
            </Tile>
          ))}
        </div>
      )}
      <AddFile
        accept="image/*"
        label={t("Import local image")}
        onFile={add}
      />
      {opened && (
        <Preview
          name={opened.name}
          use={useOf(opened.id)}
          appTexts={["Set as app background", "Clear app background"]}
          bookTexts={["Set as book background", "Clear book background"]}
          onApp={(isOn) => {
            putInApp(isOn ? opened.id : "");
            sayChanged();
          }}
          onBook={(isOn) => putInBook(isOn ? opened : null)}
          onClose={() => setOpenId("")}
        >
          <img className="background-preview" src={opened.url} alt="" />
        </Preview>
      )}
    </>
  );
};

export default BackgroundSetting;
