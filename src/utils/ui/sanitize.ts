import DOMPurify, { type Config } from "dompurify";

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);

/**
 * Cleans text from books and the web that is shown inside the app. Its own
 * styles go too: they could cover or imitate parts of the app.
 */
export const sanitizeUnsafeHtml = (html: string, config: Config = {}): string =>
  DOMPurify.sanitize(html, {
    ...config,
    FORBID_TAGS: ["style", ...(config.FORBID_TAGS || [])],
    FORBID_ATTR: ["style", ...(config.FORBID_ATTR || [])],
  }) as string;
