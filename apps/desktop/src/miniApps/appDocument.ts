/** An app's page as oren serves it: its own index.html, with a policy that keeps it to itself, oren's theme and `oren.call`. */
import { APP_CALL_PATH } from "@oren/genui/app";

import { documentWith, LINK_SCRIPT, pageHead, TELL_SCRIPT, THEME_SCRIPT } from "../pages/pageStyle.js";

/**
 * What the page loads and calls is its own. It has the origin of its own
 * address, no other app's and not oren's; its frame does the sandboxing.
 */
const APP_POLICY = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

/** Sent with everything an app's address answers. */
export const APP_HEADERS: Readonly<Record<string, string>> = {
  "content-security-policy": APP_POLICY,
  // Looking a name up would tell its owner something, too.
  "x-dns-prefetch-control": "off",
  "x-content-type-options": "nosniff",
  // A new version is a new page at the same address.
  "cache-control": "no-store",
};

/**
 * How a call shows it is from the app's own page: Chromium sends this type to
 * another address only where that allows it, and here none does. Electron
 * leaves the `Origin` header out, so there is no telling by that.
 */
export const CALL_TYPE = "application/json";

const CALL_SCRIPT = `
  window.oren = Object.freeze({
    call: async (action, input) => {
      const response = await fetch(${JSON.stringify(APP_CALL_PATH)}, { method: "POST", headers: { "content-type": ${JSON.stringify(CALL_TYPE)} }, body: JSON.stringify({ action, input: input ?? {} }) });
      const { value, error } = await response.json();
      if (error !== undefined) throw new Error(error);
      return value;
    },
  });`;

const HEAD = pageHead("", `(() => {\n  ${TELL_SCRIPT}${THEME_SCRIPT}${LINK_SCRIPT}${CALL_SCRIPT}\n})();`);

export function appDocument(html: string): string {
  return documentWith(HEAD, html);
}
