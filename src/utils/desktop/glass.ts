/** The optional frosted glass window (src-tauri/src/glass.rs). */
import toast from "react-hot-toast";
import i18n from "../../i18n";
import { APP_NAME } from "../../constants/brand";
import { vexComfirmAsync } from "../ui/dialogs";

declare var window: any;

/** "none" everywhere but Windows, browsers included. */
export const glassSupport = (): "full" | "slow" | "none" =>
  window.__EBUCK_GLASS__?.support ?? "none";
export const isGlassOn = (): boolean => window.__EBUCK_GLASS__?.on === true;

const call = async (command: string, args: Record<string, boolean>) =>
  (await import("@tauri-apps/api/core")).invoke(command, args);

/** Lets glass.css apply and matches the glass to the light or dark look. */
export const initGlass = (isDark: boolean) => {
  if (!isGlassOn()) return;
  document.documentElement.setAttribute("data-glass", "");
  call("tint_glass", { dark: isDark }).catch((error) =>
    console.error("Could not tint the glass", error)
  );
};

/** Asks, then restarts the app with or without glass. */
export const changeGlass = async (on: boolean) => {
  const accepted = await vexComfirmAsync(
    i18n.t("{{app}} will close and open again to change the window.", {
      app: APP_NAME,
    }),
    "Restart now",
    "Cancel"
  );
  if (!accepted) return;
  try {
    await call("set_glass", { on });
  } catch (error) {
    console.error("Could not change the window", error);
    toast.error(i18n.t("Could not change the window"));
  }
};
