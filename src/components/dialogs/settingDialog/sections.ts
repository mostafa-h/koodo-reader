import type { ComponentType } from "react";
import AboutSetting from "../../../containers/settings/aboutSetting";
import AiSetting from "../../../containers/settings/aiSetting";
import AppearanceSetting from "../../../containers/settings/appearanceSetting";
import BackgroundSetting from "../../../containers/settings/backgroundSetting";
import ChapterSetting from "../../../containers/settings/chapterSetting";
import DataSetting from "../../../containers/settings/dataSetting";
import FontSetting from "../../../containers/settings/fontSetting";
import GeneralSetting from "../../../containers/settings/generalSetting";
import ReadingSetting from "../../../containers/settings/readingSetting";
import ShortcutSetting from "../../../containers/settings/shortcutSetting";
import SyncSetting from "../../../containers/settings/syncSetting";
import TextSetting from "../../../containers/settings/textSetting";
import type { IconName } from "../../ui/icon";

export interface Section {
  /** `manager.settingMode` */
  mode: string;
  label: string;
  icon: IconName;
  Page: ComponentType;
}

export const GROUPS: { title: string; sections: Section[] }[] = [
  {
    title: "Preferences",
    sections: [
      {
        mode: "general",
        label: "General",
        icon: "settings",
        Page: GeneralSetting,
      },
      {
        mode: "reading",
        label: "Reading",
        icon: "open-book",
        Page: ReadingSetting,
      },
      {
        mode: "appearance",
        label: "Appearance",
        icon: "palette",
        Page: AppearanceSetting,
      },
      {
        mode: "shortcut",
        label: "Shortcuts",
        icon: "keyboard",
        Page: ShortcutSetting,
      },
      { mode: "data", label: "Data", icon: "drawer", Page: DataSetting },
      {
        mode: "sync",
        label: "Sync and backup",
        icon: "sync",
        Page: SyncSetting,
      },
      { mode: "about", label: "About", icon: "info", Page: AboutSetting },
    ],
  },
  {
    title: "Content and tools",
    sections: [
      { mode: "ai", label: "AI service", icon: "bulb", Page: AiSetting },
      {
        mode: "background",
        label: "Background",
        icon: "image",
        Page: BackgroundSetting,
      },
      {
        mode: "font",
        label: "Font management",
        icon: "font-size",
        Page: FontSetting,
      },
      {
        mode: "chapter",
        label: "TXT parser",
        icon: "chapters",
        Page: ChapterSetting,
      },
      { mode: "text", label: "Text rules", icon: "replace", Page: TextSetting },
    ],
  },
];

const ALL = GROUPS.flatMap(({ sections }) => sections);

/** General for a page that doesn't exist. */
export const findSection = (mode: string): Section =>
  ALL.find((section) => section.mode === mode) ?? ALL[0];
