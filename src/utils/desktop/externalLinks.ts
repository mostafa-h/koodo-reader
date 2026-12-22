/**
 * Web links in the installed (Tauri) app: its window ignores window.open, so
 * links go to the user's browser, after a message they can turn off.
 */
import toast from "react-hot-toast";
import i18n from "../../i18n";
import { APP_NAME } from "../../constants/brand";
import { ConfigService } from "../core";

declare var window: any;

/** Settings → General; asking is the default. */
export const ASK_BEFORE_LINKS = "isAskBeforeLinks";
export const shouldAskBeforeLinks = () =>
  ConfigService.getReaderConfig(ASK_BEFORE_LINKS) !== "no";

const escapeHtml = (text: string) => {
  const node = document.createElement("span");
  node.textContent = text;
  return node.innerHTML;
};

const askToOpen = (url: string) =>
  new Promise<boolean>((resolve) => {
    const { YES, NO } = window.vex.dialog.buttons;
    window.vex.dialog.open({
      unsafeMessage:
        `<strong>${escapeHtml(i18n.t("Open this link in your browser?"))}</strong>` +
        `<p class="external-link-note">${escapeHtml(
          i18n.t("{{app}} will open a browser window for:", {
            app: APP_NAME,
            interpolation: { escapeValue: false },
          })
        )}</p>` +
        `<p class="external-link-url">${escapeHtml(url)}</p>`,
      input:
        `<label class="external-link-ask"><input type="checkbox" name="ask" checked> ` +
        `${escapeHtml(i18n.t("Ask me every time"))}</label>`,
      contentClassName: "custom-confirm-width",
      buttons: [
        { ...YES, text: i18n.t("Open browser") },
        { ...NO, text: i18n.t("Cancel") },
      ],
      callback: (data: false | { ask?: string }) => {
        // Only an accepted message changes the setting.
        if (data && !data.ask)
          ConfigService.setReaderConfig(ASK_BEFORE_LINKS, "no");
        resolve(!!data);
      },
    });
  });

let isAsking = false;

/** Opens a web or mail link in the user's browser. */
export const openInUserBrowser = async (url: string): Promise<void> => {
  if (!/^(https?|mailto):/i.test(url) || isAsking) return;
  if (shouldAskBeforeLinks()) {
    isAsking = true;
    const accepted = await askToOpen(url).finally(() => (isAsking = false));
    if (!accepted) return;
  }
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("plugin:opener|open_url", { url });
  } catch (error) {
    console.error("Could not open the link", error);
    toast.error(i18n.t("Could not open the browser"));
  }
};
