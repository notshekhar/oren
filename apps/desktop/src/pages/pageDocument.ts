/**
 * An agent's page as oren serves it: its HTML with a policy that keeps it off
 * the network, a base style, oren's theme variables, and a small script that
 * tells the app its height, the links clicked in it and the forms submitted in
 * it (after t3code's html_render).
 *
 * Added when a page is served, not when it is saved, so old pages follow
 * changes made here.
 */
import {
  PAGE_ESCAPE_MESSAGE,
  PAGE_SIZE_MESSAGE,
  PAGE_SUBMIT_ATTRIBUTE,
  PAGE_SUBMIT_MESSAGE,
} from "@oren/genui/page";

import { documentWith, LINK_SCRIPT, pageHead, TELL_SCRIPT, THEME_SCRIPT } from "./pageStyle.js";

/**
 * Its own scripts and styles run; nothing is fetched, so a page that opens by
 * itself in a thread can't tell anybody what it holds. `sandbox` without
 * `allow-same-origin` gives it an origin of its own: no storage, no app.
 */
export const PAGE_POLICY = [
  "sandbox allow-scripts allow-forms",
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval'",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data:",
  "media-src data: blob:",
  "form-action 'none'",
].join("; ");

/** Room around the page for focus rings; it is as tall as its frame, so it never needs a scrollbar. */
const CHAT_STYLE = `html{padding:8px;scrollbar-width:none;}`;

/** Runs in the page, before anything of its own. */
const BRIDGE = `(() => {
  ${TELL_SCRIPT}${THEME_SCRIPT}${LINK_SCRIPT}

  let width = 0, height = 0;
  const measure = () => {
    const box = root.getBoundingClientRect().height;
    // scrollHeight is rounded and never less than the frame, so it counts only when the page overflows.
    const next = Math.ceil(root.scrollHeight > root.clientHeight ? Math.max(root.scrollHeight, box) : box);
    if (next === height && innerWidth === width) return;
    height = next; width = innerWidth;
    tell({ type: ${JSON.stringify(PAGE_SIZE_MESSAGE)}, width, height });
  };
  const sizes = new ResizeObserver(measure);
  sizes.observe(root);
  addEventListener("DOMContentLoaded", () => { if (document.body) sizes.observe(document.body); measure(); });
  addEventListener("load", measure);
  addEventListener("resize", measure);

  const submit = (result, state) => tell({ type: ${JSON.stringify(PAGE_SUBMIT_MESSAGE)}, json: JSON.stringify({ result: result ?? null, state }) });
  window.oren = Object.freeze({ submit: (result) => submit(result, {}) });
  // After the page's own handlers, so one of them can still stop it.
  addEventListener("submit", (event) => {
    const form = event.target;
    if (event.defaultPrevented || !form.hasAttribute(${JSON.stringify(PAGE_SUBMIT_ATTRIBUTE)})) return;
    event.preventDefault();
    const fields = new FormData(form);
    const state = {};
    for (const name of new Set(fields.keys())) {
      const values = fields.getAll(name).map((value) => (typeof value === "string" ? value : value.name));
      state[name] = values.length > 1 ? values : values[0];
    }
    const button = event.submitter;
    submit(button && (button.value || button.textContent.trim()), state);
  });
  addEventListener("keydown", (event) => {
    if (event.key === "Escape" && event.isTrusted && !event.defaultPrevented) tell({ type: ${JSON.stringify(PAGE_ESCAPE_MESSAGE)} });
  });
})();`;

const HEAD = pageHead(CHAT_STYLE, BRIDGE);

export function pageDocument(html: string): string {
  return documentWith(HEAD, html);
}
