/**
 * Copies of the covers of Wishlist and Read entries. An entry itself has only
 * the picture's address, which sync passes on; every device keeps a copy of
 * its own, named after that address.
 */
import CryptoJS from "crypto-js";
import { LocalFileManager } from "../file/localFile";
import { pictureStore } from "../file/pictureStore";
import { isFolderMode } from "../storage/databaseService";
import { downloadPicture } from "./bookCovers";
import { CATALOG_CHANGE_EVENT, listCatalogBooks } from "./catalogStore";

const store = pictureStore("catalog");
const isWebAddress = (url?: string): url is string =>
  !!url && /^https?:/i.test(url);
const nameOf = (url: string) => CryptoJS.MD5(url).toString();

/** The copy of a cover as a data URL, or "" when there is none. */
export const loadKeptCover = async (url?: string): Promise<string> =>
  isWebAddress(url) ? store.load(nameOf(url)) : "";

/** The addresses in use, each once. */
export const listCoverAddresses = (): string[] => [
  ...new Set(
    listCatalogBooks()
      .map((book) => book.cover)
      .filter(isWebAddress)
  ),
];

/** For the backup: the names of the copies and the pictures. */
export const loadKeptCovers = async function* () {
  for (const url of listCoverAddresses()) {
    const picture = await loadKeptCover(url).catch(() => "");
    if (picture) yield { name: nameOf(url), picture };
  }
};

/** For a restore: a copy under the name it had in the backup. */
export const saveKeptCover = (name: string, picture: string) =>
  store.save(name, picture);

/** Between two downloads, to go easy on Open Library. */
const PAUSE = 250;
const START_DELAY = 3000;

/** Downloads what is missing, one after the other, until it is stopped. */
export const makeCoverKeeper = (pause = PAUSE) => {
  let known = new Set<string>();
  /** Not tried again before the app starts or is online again. */
  const failed = new Set<string>();
  let used: string[] = [];
  let mode: boolean | null = null;
  let isStopped = false;
  let running: Promise<void> | null = null;
  let isWanted = false;

  const canStore = async () =>
    !isFolderMode() ||
    (await LocalFileManager.getPermissionStatus()).hasAccess;

  const runOnce = async () => {
    if (!(await canStore())) return;
    if (mode !== isFolderMode()) {
      mode = isFolderMode();
      known = new Set();
    }
    const wanted = listCoverAddresses();
    // Only what this app saw go: another device may share the folder.
    for (const url of used)
      if (!wanted.includes(url)) {
        await store.remove(nameOf(url));
        known.delete(url);
      }
    used = wanted;
    for (const url of wanted) {
      if (isStopped || isWanted) return;
      if (known.has(url) || failed.has(url)) continue;
      if (!(await loadKeptCover(url))) {
        if (navigator.onLine === false) return;
        let picture = "";
        try {
          picture = await downloadPicture(url);
        } catch (error) {
          // Some sites don't allow it. The entry goes on using the address.
          console.warn("A cover could not be downloaded", error);
          failed.add(url);
        }
        if (picture) await store.save(nameOf(url), picture);
        await new Promise((resolve) => setTimeout(resolve, pause));
        if (!picture) continue;
      }
      known.add(url);
    }
  };

  /** Looks for work; a call while it is working makes it look again. */
  const run = (): Promise<void> => {
    isWanted = true;
    running ??= (async () => {
      try {
        while (isWanted && !isStopped) {
          isWanted = false;
          await runOnce();
        }
      } catch (error) {
        console.error("A cover could not be stored", error);
      } finally {
        running = null;
      }
    })();
    return running;
  };

  return {
    run,
    retry: () => {
      failed.clear();
      return run();
    },
    stop: () => {
      isStopped = true;
    },
  };
};

/** Keeps copies while the library is open. Gives a function that stops it. */
export const startKeepingCovers = () => {
  const keeper = makeCoverKeeper();
  const timer = setTimeout(keeper.run, START_DELAY);
  window.addEventListener(CATALOG_CHANGE_EVENT, keeper.run);
  window.addEventListener("online", keeper.retry);
  // The user may have opened the library folder in the meantime.
  window.addEventListener("focus", keeper.run);
  return () => {
    clearTimeout(timer);
    keeper.stop();
    window.removeEventListener(CATALOG_CHANGE_EVENT, keeper.run);
    window.removeEventListener("online", keeper.retry);
    window.removeEventListener("focus", keeper.run);
  };
};
