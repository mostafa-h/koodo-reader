import { ConfigService } from "../core";
import Book from "../../models/Book";
import BookUtil from "./bookUtil";
declare var window: any;
export function getLoginParamsFromUrl() {
  const url = document.location.href;
  const params = {};
  const queryString = url.split("?")[1] || "";
  const regex = /([^&;=]+)=?([^&;]*)/g;
  let match;

  while ((match = regex.exec(queryString))) {
    params[decodeURIComponent(match[1])] = decodeURIComponent(match[2]);
  }

  return params;
}
export const upgradeConfig = async (): Promise<Boolean> => {
  try {
    if (ConfigService.getItem("isUpgradedConfig") === "yes") {
      return true;
    }
    //upgrade shelf

    let shelfList = ConfigService.getAllMapConfig("shelfList");
    if ("New" in shelfList) {
      ConfigService.deleteMapConfig("New", "shelfList");
    }
    let sortedShelfList =
      ConfigService.getAllListConfig("sortedShelfList") || [];
    if (sortedShelfList.length === 0) {
      ConfigService.setAllListConfig(
        Object.keys(shelfList).filter((item) => item !== "New"),
        "sortedShelfList"
      );
    }

    //upgrade noteSortCode
    let json = ConfigService.getItem("noteSortCode");
    if (json) {
      ConfigService.setReaderConfig("noteSortCode", json);
    }

    //upgrade bookSortCode
    json = ConfigService.getItem("bookSortCode");
    if (json) {
      ConfigService.setReaderConfig("bookSortCode", json);
    }

    json = ConfigService.getItem("pdfjs.history");
    if (json) {
      try {
        const history = JSON.parse(json);
        if (history.files && history.files.length > 0) {
          for (let i = 0; i < history.files.length; i++) {
            const file = history.files[i];
            if (file.fingerprint) {
              let book: Book | null = await BookUtil.getPDFBookByMd5(
                file.fingerprint
              );
              if (book) {
                ConfigService.setObjectConfig(
                  book.key,
                  {
                    ...file,
                    chapterDocIndex: file.page - 1 + "",
                    chapterHref: "title" + (file.page - 1),
                  },
                  "recordLocation"
                );
              }
            }
          }
        }
      } catch (error) {
        console.error("Failed to parse pdfjs.history:", error);
      }
    }

    //remove dropbox token
    ConfigService.setReaderConfig("dropbox_token", "");

    ConfigService.setItem("isUpgradedConfig", "yes");
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
};
