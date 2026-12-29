/**
 * What every page an agent wrote starts from, in the chat or as a mini app:
 * oren's colours as variables, a base style, and the scripts that follow the
 * app's theme and hand it the links clicked.
 */
import { PAGE_LINK_MESSAGE, PAGE_THEME_HASH, PAGE_THEME_MESSAGE } from "@oren/genui/page";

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

const PAGE_STYLE = `
:root{color-scheme:light;${LIGHT}${LIGHT_CHART}--radius:0.625rem;
--font-sans:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;--font-mono:"SF Mono",SFMono-Regular,Menlo,Consolas,monospace;}
:root[data-appearance="dark"]{color-scheme:dark;${DARK}${DARK_CHART}}
html{box-sizing:border-box;background:var(--background);color:var(--foreground);font-family:var(--font-sans);
font-size:14px;line-height:1.5;-webkit-font-smoothing:antialiased;}
body{margin:0;}
code,kbd,pre,samp{font-family:var(--font-mono);}
:where(:focus-visible){outline:2px solid var(--ring);outline-offset:-2px;}`;

/** To the app around the page, when there is one. */
export const TELL_SCRIPT = `const tell = (message) => { if (window.parent !== window) window.parent.postMessage(message, "*"); };`;

/** Takes up the theme in the page's address, then every one the app sends. */
export const THEME_SCRIPT = `
  const root = document.documentElement;
  const sheet = document.getElementById("oren-theme");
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
  });`;

/** A link never leads the page away: the app opens it. Needs TELL_SCRIPT. */
export const LINK_SCRIPT = `
  addEventListener("click", (event) => {
    const link = event.composedPath().find((node) => node.matches && node.matches("a[href]"));
    if (!link || link.getAttribute("href").startsWith("#")) return;
    event.preventDefault();
    if (event.isTrusted) tell({ type: ${JSON.stringify(PAGE_LINK_MESSAGE)}, url: link.href });
  }, true);`;


/** Peer connections go round a page's policy, straight to the network. */
const NO_PEERS = "for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection']) delete window[name];";

/** oren's part of a page: the theme the app sends goes in `#oren-theme`, after the base style. */
export function pageHead(style: string, script: string): string {
  return (
    '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    `<style>${PAGE_STYLE}${style}</style><style id="oren-theme"></style><script>${NO_PEERS}${script}</script>`
  );
}

const DOCTYPE = /^\s*<!doctype[^>]*>/i;

/**
 * The page with oren's part first. The parser opens `<html>` and `<head>` by
 * itself for it, and it must come first so the page's own styles win over the
 * base ones. Always under a doctype: without one the page is laid out in
 * quirks mode, where its height is the frame's.
 */
export function documentWith(head: string, html: string): string {
  const doctype = DOCTYPE.exec(html)?.[0];
  return `<!doctype html>${head}${doctype ? html.slice(doctype.length) : html}`;
}
