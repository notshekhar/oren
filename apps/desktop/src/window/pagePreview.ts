/**
 * Draws a page in a window nobody sees and takes its picture, so an agent can
 * look at what it made before it shows it.
 */
import { pageThemeHash } from "@oren/genui/page";
import { BrowserWindow, nativeTheme } from "electron";

import type { ConsoleLine, PagePreview, PageShot } from "../mcp/tools/pages.js";
import type { AppPreview } from "../miniApps/index.js";
import { servePreview } from "./pageProtocol.js";

/** A page that takes longer is stuck, most likely in a script that never ends. */
const PREVIEW_TIMEOUT_MS = 15_000;
/** Time for the page to draw, and for a chart's opening animation to finish. */
const SETTLE_MS = 700;
/** An app may draw itself in for longer than that; its picture waits this long for it to finish. */
const INTRO_MAX_MS = 3_000;
/** The picture stops here; the agent is told the page's full height. */
const SHOT_MAX_HEIGHT = 3000;
const FIRST_HEIGHT = 600;
/** The panel beside the chat, as it usually is: an app is laid out for it. */
const APP_SIZE = { width: 480, height: 640 };
const CONSOLE_LINES = 30;

export const previewPage: PagePreview = async (html, { width, appearance }) => {
  const served = servePreview(html);
  try {
    return await inHiddenWindow({ width, height: FIRST_HEIGHT }, async (window) => {
      const console = await open(window, served.url, appearance);
      return { ...(await shootWhole(window, width)), console };
    });
  } finally {
    served.release();
  }
};

/** An app fills its panel and scrolls inside, so its picture is the panel's. */
export const previewApp: AppPreview = (url, appearance) =>
  inHiddenWindow(APP_SIZE, async (window) => {
    const console = await open(window, url, appearance);
    await introOver(window);
    const image = await window.webContents.capturePage();
    return { png: image.toPNG(), console };
  });

async function inHiddenWindow<T>(size: { readonly width: number; readonly height: number }, work: (window: BrowserWindow) => Promise<T>): Promise<T> {
  const window = new BrowserWindow({
    show: false,
    ...size,
    useContentSize: true,
    // Offscreen, because a hidden window is not painted otherwise.
    webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  try {
    return await withTimeout(work(window), PREVIEW_TIMEOUT_MS);
  } finally {
    window.destroy();
  }
}

/** Loads a page and gives it time to draw. What it writes to the console keeps arriving in the answer. */
async function open(window: BrowserWindow, url: string, appearance?: "light" | "dark"): Promise<readonly ConsoleLine[]> {
  const theme = { appearance: appearance ?? (nativeTheme.shouldUseDarkColors ? "dark" : "light"), variables: {} } as const;
  const { webContents } = window;
  const lines: ConsoleLine[] = [];
  webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  webContents.on("will-navigate", (event) => event.preventDefault());
  webContents.on("console-message", ({ level, message }) => {
    if (lines.length < CONSOLE_LINES) lines.push({ level, text: message.slice(0, 500) });
  });
  await window.loadURL(url + pageThemeHash(theme));
  await sleep(SETTLE_MS);
  return lines;
}

/** Until nothing on the page is still fading or sliding in. What moves forever isn't waited for. */
async function introOver({ webContents }: BrowserWindow): Promise<void> {
  await webContents.executeJavaScript(`(async () => {
    const until = performance.now() + ${INTRO_MAX_MS};
    const moving = () => document.getAnimations().filter((a) => a.playState === "running" && Number.isFinite(a.effect?.getComputedTiming().endTime));
    while (moving().length > 0 && performance.now() < until) await new Promise((next) => setTimeout(next, 50));
  })()`);
}

async function shootWhole(window: BrowserWindow, width: number): Promise<Omit<PageShot, "console">> {
  const { webContents } = window;
  const contentHeight = (await webContents.executeJavaScript(
    "Math.ceil(Math.max(document.documentElement.getBoundingClientRect().height, document.body ? document.body.scrollHeight : 0))",
  )) as number;
  const height = Math.min(SHOT_MAX_HEIGHT, Math.max(1, contentHeight));
  window.setContentSize(width, height);
  await sleep(SETTLE_MS / 2);
  const image = await webContents.capturePage({ x: 0, y: 0, width, height });
  return { png: image.toPNG(), contentHeight, shownHeight: height };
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
