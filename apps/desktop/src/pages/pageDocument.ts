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
  PAGE_LINK_MESSAGE,
  PAGE_SIZE_MESSAGE,
  PAGE_SUBMIT_ATTRIBUTE,
  PAGE_SUBMIT_MESSAGE,
  PAGE_THEME_HASH,
  PAGE_THEME_MESSAGE,
} from "@oren/genui/page";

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

const LIGHT = `--background:#ffffff;--foreground:#27272a;--card:#ffffff;--card-foreground:#27272a;--popover:#ffffff;--popover-foreground:#27272a;
--secondary:#f4f4f5;--secondary-foreground:#27272a;--muted:#f4f4f5;--muted-foreground:#52525b;--border:#e4e4e7;--input:#d4d4d8;
--ring:#2a5bd7;--primary:#2a5bd7;--primary-foreground:#ffffff;--destructive:#ef4444;--destructive-foreground:#b91c1c;
--warning:#f59e0b;--warning-foreground:#b45309;--success:#10b981;--success-foreground:#047857;--info:#3b82f6;--info-foreground:#1d4ed8;`;

const DARK = `--background:#181818;--foreground:#e6e6e6;--card:#1b1b1b;--card-foreground:#e6e6e6;--popover:#212121;--popover-foreground:#e6e6e6;
--secondary:#282828;--secondary-foreground:#e6e6e6;--muted:#242424;--muted-foreground:#a8a8a8;--border:#282828;--input:#343434;
--ring:#4f8ff7;--primary:#4f8ff7;--primary-foreground:#ffffff;--destructive:#f27474;--destructive-foreground:#f27474;
--warning:#f5a04a;--warning-foreground:#f5a04a;--success:#6cc58a;--success-foreground:#6cc58a;--info:#4f8ff7;--info-foreground:#6fa3f8;`;

/** Chart colours are oren's to pick, not the theme's: six that stay apart on its background. */
const LIGHT_CHART = "--chart-1:var(--primary);--chart-2:#0d9488;--chart-3:#d97706;--chart-4:#9333ea;--chart-5:#e11d48;--chart-6:#65a30d;";
const DARK_CHART = "--chart-1:var(--primary);--chart-2:#2dd4bf;--chart-3:#fbbf24;--chart-4:#c084fc;--chart-5:#fb7185;--chart-6:#a3e635;";

const BASE_STYLE = `
:root{color-scheme:light;${LIGHT}${LIGHT_CHART}--radius:0.625rem;
--font-sans:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;--font-mono:"SF Mono",SFMono-Regular,Menlo,Consolas,monospace;}
:root[data-appearance="dark"]{color-scheme:dark;${DARK}${DARK_CHART}}
html{box-sizing:border-box;padding:8px;background:var(--background);color:var(--foreground);font-family:var(--font-sans);
font-size:14px;line-height:1.5;-webkit-font-smoothing:antialiased;scrollbar-width:none;}
body{margin:0;}
code,kbd,pre,samp{font-family:var(--font-mono);}
:where(:focus-visible){outline:2px solid var(--ring);outline-offset:-2px;}`;

/** Runs in the page, before anything of its own. */
const BRIDGE = `(() => {
  const root = document.documentElement;
  const sheet = document.getElementById("oren-theme");
  const tell = (message) => { if (window.parent !== window) window.parent.postMessage(message, "*"); };

  const applyTheme = (theme) => {
    if (!theme || typeof theme !== "object") return;
    root.dataset.appearance = theme.appearance === "dark" ? "dark" : "light";
    const rules = Object.entries(theme.variables || {})
      .filter(([name]) => /^--[a-z0-9-]+$/.test(name))
      .map(([name, value]) => name + ":" + String(value).replace(/[;{}<>]/g, "") + ";");
    // As specific as the dark defaults, and after them.
    sheet.textContent = rules.length ? ":root[data-appearance]{" + rules.join("") + "}" : "";
  };
  if (location.hash.startsWith(${JSON.stringify(PAGE_THEME_HASH)})) {
    try { applyTheme(JSON.parse(decodeURIComponent(location.hash.slice(${PAGE_THEME_HASH.length})))); } catch {}
  }
  addEventListener("message", (event) => {
    if (event.source === window.parent && event.data && event.data.type === ${JSON.stringify(PAGE_THEME_MESSAGE)}) applyTheme(event.data.theme);
  });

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

  addEventListener("click", (event) => {
    const link = event.composedPath().find((node) => node.matches && node.matches("a[href]"));
    if (!link || link.getAttribute("href").startsWith("#")) return;
    event.preventDefault();
    if (event.isTrusted) tell({ type: ${JSON.stringify(PAGE_LINK_MESSAGE)}, url: link.href });
  }, true);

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

const HEAD =
  '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
  `<style>${BASE_STYLE}</style><style id="oren-theme"></style><script>${BRIDGE}</script>`;

const DOCTYPE = /^\s*<!doctype[^>]*>/i;

/**
 * The page with oren's part first. The parser opens `<html>` and `<head>` by
 * itself for it, and it must come first so the page's own styles win over the
 * base ones. Always under a doctype: without one the page is laid out in
 * quirks mode, where its height is the frame's.
 */
export function pageDocument(html: string): string {
  const doctype = DOCTYPE.exec(html)?.[0];
  return `<!doctype html>${HEAD}${doctype ? html.slice(doctype.length) : html}`;
}
