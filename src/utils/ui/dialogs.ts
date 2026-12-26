/** Small windows that ask something, made with vex (loaded by index.html). */
import { RELEASES_URL } from "../../constants/brand";
import i18n from "../../i18n";
import { ConfigService } from "../core";
import { openExternalUrl } from "../desktop/links";
import { isTauri } from "../opds/httpFetch";
import { escapeHtml } from "./sanitize";

/**
 * Translates whole messages. They may hold names and addresses, so nothing in
 * them has a meaning to i18next (it splits at colons otherwise).
 */
const translate = (text: string): string =>
  String(i18n.t(text, { nsSeparator: false, skipInterpolation: true } as any));

const withBreaks = (html: string) => html.replace(/\r?\n/g, "<br>");

/** vex takes HTML without tags for plain text, and would show its escapes. */
const parse = (html: string) =>
  document.createRange().createContextualFragment(html);

/** The answers by field name, or false when cancelled. */
const open = (options: {
  html: string;
  input?: string;
  yes?: string;
  no?: string;
  className?: string;
}): Promise<Record<string, string> | false> =>
  new Promise((resolve) => {
    const { dialog } = (window as any).vex;
    dialog.open({
      unsafeMessage: options.html && parse(options.html),
      input: options.input || "",
      contentClassName: options.className || "",
      buttons: [
        { ...dialog.buttons.YES, text: translate(options.yes || "Confirm") },
        { ...dialog.buttons.NO, text: translate(options.no || "Cancel") },
      ],
      callback: resolve,
    });
  });

/** Asks for a line of text; false when cancelled. */
export const vexPromptAsync = async (
  message: string,
  placeholder = "",
  value = ""
): Promise<string | false> => {
  const answer = await open({
    html: escapeHtml(message),
    input: `<input name="vex" type="text" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}">`,
  });
  return answer && (answer.vex ?? "");
};

/** Asks for a longer text; false when cancelled. */
export const vexTextareaAsync = async (
  message: string,
  value = ""
): Promise<string | false> => {
  const answer = await open({
    html: withBreaks(escapeHtml(translate(message))),
    input: `<textarea name="vex-textarea" rows="10">${escapeHtml(value)}</textarea>`,
  });
  return answer && (answer["vex-textarea"] ?? "");
};

/** Asks yes or no. The message may be HTML: escape names in it. */
export const vexComfirmAsync = async (
  message: string,
  yes = "Confirm",
  no = "Cancel"
): Promise<boolean> => {
  // A translation can come from someone else's file, so it is only text.
  const text = translate(message);
  return !!(await open({
    html: text === message ? message : escapeHtml(text),
    yes,
    no,
    className: "custom-confirm-width",
  }));
};

type FormField =
  | string
  | { type?: string; placeholder?: string; value?: string };

/** A form with a line per field. A value with "[" is a hint, not a value. */
export const vexOpenAsync = async (
  fields: Record<string, FormField>,
  message: string,
  labels: Record<string, string> = {}
): Promise<Record<string, string> | false> => {
  const names = Object.keys(fields);
  const lines = names.map((name) => {
    const field = fields[name];
    const {
      type = "text",
      placeholder = "",
      value = "",
    } = typeof field === "object"
      ? field
      : field.includes("[")
        ? { placeholder: field }
        : { value: field };
    return (
      `<label class="vex-form-field">${escapeHtml(labels[name] || name)}` +
      `<input name="${escapeHtml(name)}" type="${escapeHtml(type)}" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}"></label>`
    );
  });
  const answer = await open({
    html: withBreaks(escapeHtml(message)),
    input: lines.join(""),
  });
  // Fields left empty aren't in the answer.
  return (
    answer &&
    Object.fromEntries(names.map((name) => [name, answer[name] ?? ""]))
  );
};

const STORAGE_WARNING =
  "This browser can delete your library when space runs low. The desktop app keeps it safe, and so does a library folder in Chrome or Edge.";

/**
 * Tells new users of the web version, once, that the browser may clear their
 * data. False when they want to think about where to keep it.
 */
export const confirmBrowserStorageWarningAsync = async (
  choosing = false
): Promise<boolean> => {
  if (
    isTauri() ||
    ConfigService.getItem("isNewUser") !== "yes" ||
    ConfigService.getItem("isStorageWarningShown") === "yes"
  )
    return true;
  const first = choosing
    ? await vexComfirmAsync(STORAGE_WARNING, "Think about it", "Still insist")
    : await vexComfirmAsync(
        STORAGE_WARNING,
        "Download desktop app",
        "I understand"
      );
  if (choosing && first) return false;
  ConfigService.setItem("isStorageWarningShown", "yes");
  if (first) openExternalUrl(RELEASES_URL);
  return true;
};
