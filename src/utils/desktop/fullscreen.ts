/** Full screen: the app's window, or the page in a browser. */
import { hasNativeFolder } from "../mobile/nativeFolder";
import { isTauri } from "../opds/httpFetch";

const appWindow = async () =>
  (await import("@tauri-apps/api/window")).getCurrentWindow();

/** Android's app always fills the screen. */
const isAlwaysFull = () => isTauri() && hasNativeFolder();

/** Whether it was turned on here, and not with the window's own buttons. */
let isOurs = false;

export const isFullscreen = async (): Promise<boolean> => {
  if (isAlwaysFull()) return false;
  if (document.fullscreenElement) return true;
  return isTauri() && (await appWindow()).isFullscreen();
};

const setFullscreen = async (on: boolean) => {
  isOurs = on;
  if (isTauri()) await (await appWindow()).setFullscreen(on);
  else if (on) await document.documentElement.requestFullscreen();
  else if (document.fullscreenElement) await document.exitFullscreen();
};

export const toggleFullscreen = async () => {
  if (isAlwaysFull()) return;
  // A browser only allows it right after a key or click.
  if (isTauri()) await setFullscreen(!(await isFullscreen()));
  else await setFullscreen(!document.fullscreenElement);
};

/** False when it wasn't on. */
export const leaveFullscreen = async (): Promise<boolean> => {
  if (!(await isFullscreen())) return false;
  await setFullscreen(false);
  return true;
};

/** Ends the full screen the reader turned on. */
export const endOwnFullscreen = async () => {
  if (!isOurs) return;
  isOurs = false;
  await leaveFullscreen();
};
