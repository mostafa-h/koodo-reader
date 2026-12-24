/** Links to other sites, which never open inside the app. */
import i18n from "../../i18n";
import { isTauri } from "../opds/httpFetch";
import { vexComfirmAsync } from "../ui/dialogs";
import { escapeHtml } from "../ui/sanitize";
import { openInUserBrowser } from "./externalLinks";

export const openExternalUrl = (url: string): void => {
  if (isTauri()) openInUserBrowser(url);
  else window.open(url, "_blank", "noopener");
};

let isAsking = false;

const askAndOpen = async (url: string) => {
  // The installed app asks by itself.
  if (isTauri()) return openExternalUrl(url);
  if (isAsking) return;
  isAsking = true;
  try {
    const question = i18n.t("Do you want to open this link in browser");
    const html = `${escapeHtml(question)}<br>${escapeHtml(url)}`;
    if (await vexComfirmAsync(html)) openExternalUrl(url);
  } finally {
    isAsking = false;
  }
};

const handleClick = (event: MouseEvent) => {
  // The right button only opens a menu.
  if (event.button === 2) return;
  const link = (event.target as Element | null)?.closest?.("a[href]");
  const address = link?.getAttribute("href");
  if (!link || !address || address.startsWith("#")) return;
  // Files the app gives the user.
  if (link.hasAttribute("download") && /^(blob|data):/i.test(address)) return;
  event.preventDefault();
  try {
    const url = new URL(address, document.baseURI);
    if (["http:", "https:", "mailto:"].includes(url.protocol))
      askAndOpen(url.href);
  } catch {
    // Not an address.
  }
};

/** Before the page's own handlers, so that no link gets around it. */
export const initExternalLinkGuard = (): void => {
  document.addEventListener("click", handleClick, true);
  document.addEventListener("auxclick", handleClick, true);
};
