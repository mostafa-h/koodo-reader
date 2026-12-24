import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { ConfigService } from "../../../utils/core";
import BackgroundUtil, {
  type BackgroundMeta,
} from "../../../utils/file/backgroundUtil";
import { blobToDataUrl } from "../../../utils/file/dataUrl";
import { applyAppBackgroundImage } from "../../../utils/reader/launchUtil";
import { Empty, sayChanged } from "../parts";
import { AddFile, Preview, Tile } from "../parts/assets";
import "./backgroundSetting.css";

const SETTING = "appBackgroundImage";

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

const isInApp = (id: string) => ConfigService.getReaderConfig(SETTING) === id;

const BackgroundSetting = () => {
  const { t } = useTranslation();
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
    ConfigService.setReaderConfig(SETTING, id);
    applyAppBackgroundImage();
    setChanges((count) => count + 1);
  };

  const remove = async (id: string) => {
    try {
      await BackgroundUtil.deleteImage(id);
      BackgroundUtil.deleteImageMeta(id);
      BackgroundUtil.removeImageId(id);
      if (isInApp(id)) putInApp("");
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
              isInApp={isInApp(id)}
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
          uses={[
            {
              isOn: isInApp(opened.id),
              texts: ["Set as app background", "Clear app background"],
              onChange: (isOn) => {
                putInApp(isOn ? opened.id : "");
                sayChanged();
              },
            },
          ]}
          onClose={() => setOpenId("")}
        >
          <img className="background-preview" src={opened.url} alt="" />
        </Preview>
      )}
    </>
  );
};

export default BackgroundSetting;
