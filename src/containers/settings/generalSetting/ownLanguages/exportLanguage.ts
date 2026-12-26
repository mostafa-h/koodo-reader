import toast from "react-hot-toast";
import i18n from "../../../../i18n";
import { saveFile } from "../../../../utils/file/saveFile";
import { toFileContent, toFileName } from "../../../../utils/ownLanguages/file";
import type { OwnLanguage } from "../../../../utils/ownLanguages/store";

export const sayProblem = (error: unknown) => {
  console.error("The translation could not be saved", error);
  toast.error(i18n.t("Error happened"), { id: "own-language" });
};

export const exportLanguage = async (language: OwnLanguage) => {
  const content = new Blob([toFileContent(language)], {
    type: "application/json",
  });
  try {
    if ((await saveFile(content, toFileName(language.name))) === "success")
      toast.success(i18n.t("Export successful"));
  } catch (error) {
    sayProblem(error);
  }
};
