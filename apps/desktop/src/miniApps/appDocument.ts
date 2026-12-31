/** An app's page as oren serves it: its own index.html, with a policy that keeps it to itself, oren's theme and script. */
import { documentWith, LINK_SCRIPT, pageHead, TELL_SCRIPT, THEME_SCRIPT } from "../pages/pageStyle.js";
import { APP_PAGE_SCRIPT } from "./appPageScript.js";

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

const HEAD = pageHead("", `(() => {\n  ${TELL_SCRIPT}${THEME_SCRIPT}${LINK_SCRIPT}${APP_PAGE_SCRIPT}\n})();`);

export function appDocument(html: string): string {
  return documentWith(HEAD, html);
}
