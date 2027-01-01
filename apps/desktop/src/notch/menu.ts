/** The popup under oren's icon in the Mac's menu bar: the threads, and a new job. It goes as soon as the person is elsewhere. */
import { BrowserWindow, type Rectangle, screen } from "electron";

import { MENU_HASH } from "./protocol.js";
import type { NotchPage } from "./window.js";

const WIDTH = 430;
/** Until the page says how high it is. */
const FIRST_HEIGHT = 120;
/** Between the menu bar and the popup, and between it and the side of the screen. */
const GAP = 6;
/** A press on the icon takes the popup's focus first, which closes it: the click that follows must not open it again. */
const SAME_CLICK_MS = 300;

/** Under the middle of the icon, and on its screen. */
export function boundsUnder(icon: Rectangle, workArea: Rectangle, height: number): Rectangle {
  const wanted = Math.round(icon.x + (icon.width - WIDTH) / 2);
  const x = Math.max(workArea.x + GAP, Math.min(wanted, workArea.x + workArea.width - WIDTH - GAP));
  return { x, y: icon.y + icon.height + GAP, width: WIDTH, height: Math.min(Math.ceil(height), workArea.height - 2 * GAP) };
}

export class NotchMenu {
  readonly #page: NotchPage;
  #window: BrowserWindow | null = null;
  /** Where it hangs; null while it is not open. */
  #icon: Rectangle | null = null;
  /** Null until the page is drawn. */
  #height: number | null = null;
  #closedAt = 0;

  constructor(page: NotchPage) {
    this.#page = page;
  }

  /** Loads the page before it is asked for, which then takes no time at all. */
  prepare(): void {
    if (!this.#live) this.#window = this.#create();
  }

  toggle(icon: Rectangle): void {
    if (Date.now() - this.#closedAt < SAME_CLICK_MS) return;
    if (this.#icon) return this.close();
    this.#icon = icon;
    this.prepare();
    this.#show();
  }

  fit(height: number): void {
    this.#height = height;
    this.#show();
  }

  close(): void {
    const window = this.#live;
    if (this.#icon) this.#closedAt = Date.now();
    // Opened anew each time: what was half typed in it, or open, is over.
    this.#window = null;
    this.#icon = null;
    this.#height = null;
    window?.destroy();
  }

  send(channel: string, payload?: unknown): void {
    this.#live?.webContents.send(channel, payload);
  }

  get #live(): BrowserWindow | null {
    return this.#window && !this.#window.isDestroyed() ? this.#window : null;
  }

  #show(): void {
    const window = this.#live;
    if (!window || !this.#icon || this.#height === null) return;
    window.setBounds(boundsUnder(this.#icon, screen.getDisplayMatching(this.#icon).workArea, this.#height));
    if (!window.isVisible()) window.show();
  }

  #create(): BrowserWindow {
    const window = new BrowserWindow({
      width: WIDTH,
      height: FIRST_HEIGHT,
      show: false,
      frame: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      backgroundColor: "#16181d",
      // Takes clicks and the keyboard without bringing oren's own window forward.
      type: "panel",
      webPreferences: { preload: this.#page.preloadPath, contextIsolation: true, nodeIntegration: false, sandbox: false },
    });
    window.setAlwaysOnTop(true, "pop-up-menu");
    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event) => event.preventDefault());
    window.on("blur", () => this.close());
    void window.loadURL(`${this.#page.url}${MENU_HASH}`);
    return window;
  }
}
