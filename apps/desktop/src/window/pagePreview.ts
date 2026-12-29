/**
 * Draws a page in a window nobody sees and takes its picture, so an agent can
 * look at what it made before it shows it.
 */
import { pageThemeHash } from "@oren/genui/page";
import { BrowserWindow, nativeTheme } from "electron";

import type { ConsoleLine, PagePreview, PageShot } from "../mcp/tools/pages.js";
import { servePreview } from "./pageProtocol.js";

/** A page that takes longer is stuck, most likely in a script that never ends. */
const PREVIEW_TIMEOUT_MS = 15_000;
/** Time for the page to draw, and for a chart's opening animation to finish. */
const SETTLE_MS = 700;
/** The picture stops here; the agent is told the page's full height. */
const SHOT_MAX_HEIGHT = 3000;
const FIRST_HEIGHT = 600;
const CONSOLE_LINES = 30;

export const previewPage: PagePreview = async (html, { width, appearance }) => {
  const served = servePreview(html);
  const window = new BrowserWindow({
    show: false,
    width,
    height: FIRST_HEIGHT,
    useContentSize: true,
    // Offscreen, because a hidden window is not painted otherwise.
    webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  const theme = { appearance: appearance ?? (nativeTheme.shouldUseDarkColors ? "dark" : "light"), variables: {} } as const;
  try {
    return await withTimeout(shoot(window, served.url + pageThemeHash(theme), width), PREVIEW_TIMEOUT_MS);
  } finally {
    window.destroy();
    served.release();
  }
};

async function shoot(window: BrowserWindow, url: string, width: number): Promise<PageShot> {
  const { webContents } = window;
  const lines: ConsoleLine[] = [];
  webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  webContents.on("will-navigate", (event) => event.preventDefault());
  webContents.on("console-message", ({ level, message }) => {
    if (lines.length < CONSOLE_LINES) lines.push({ level, text: message.slice(0, 500) });
  });
  await window.loadURL(url);
  await sleep(SETTLE_MS);
  const contentHeight = (await webContents.executeJavaScript(
    "Math.ceil(Math.max(document.documentElement.getBoundingClientRect().height, document.body ? document.body.scrollHeight : 0))",
  )) as number;
  const height = Math.min(SHOT_MAX_HEIGHT, Math.max(1, contentHeight));
  window.setContentSize(width, height);
  await sleep(SETTLE_MS / 2);
  const image = await webContents.capturePage({ x: 0, y: 0, width, height });
  return { png: image.toPNG(), contentHeight, shownHeight: height, console: lines };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("The page took over 15 seconds to draw. Look for a script that never ends.")), ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}
