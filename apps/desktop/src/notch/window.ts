/**
 * The window the notch is drawn in. The menu bar beside it and the apps beneath
 * it keep their clicks: on a Mac the window stays one size and lets the pointer
 * through where nothing is drawn; elsewhere it is always just as large as what is.
 * It never comes to the front by itself: what the person types goes on going
 * where it went, until they click into a field of the notch.
 */
import { BrowserWindow, shell } from "electron";

import type { NotchNative } from "./native.js";
import { boundsFor, type Placed } from "./place.js";
import { NOTCH_CHANNELS, type Size } from "./protocol.js";

export interface NotchPage {
  readonly url: string;
  readonly preloadPath: string;
}

const isMac = process.platform === "darwin";

/**
 * Room for the notch at its largest (apps/web/src/notch/size.ts, notch.css). On
 * a Mac a window that changes its size shows its last picture moved to the side
 * until the page has drawn a new one, so there it never does.
 */
const MAC_SIZE: Size = { width: 520, height: 560 };
/** Elsewhere, until the page says what it needs. Electron makes no empty window. */
const FIRST_SIZE: Size = isMac ? MAC_SIZE : { width: 1, height: 1 };

export class NotchWindow {
  readonly #page: NotchPage;
  readonly #native: NotchNative;
  #window: BrowserWindow | null = null;
  #placed: Placed;
  /** What is drawn, and the room for it; null while there is nothing to draw. */
  #drawn: { readonly size: Size; readonly room: Size } | null = null;
  #isPointerOver = false;

  constructor(page: NotchPage, native: NotchNative, placed: Placed) {
    this.#page = page;
    this.#native = native;
    this.#placed = placed;
  }

  get #live(): BrowserWindow | null {
    return this.#window && !this.#window.isDestroyed() ? this.#window : null;
  }

  get isOpen(): boolean {
    return this.#live !== null;
  }

  open(hiddenFromSharing: boolean): void {
    if (this.#live) return;
    const window = new BrowserWindow({
      ...boundsFor(this.#placed, FIRST_SIZE),
      show: false,
      transparent: true,
      frame: false,
      hasShadow: false,
      // macOS would round all four, and the top ones have to run into the screen's edge.
      roundedCorners: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: false,
      skipTaskbar: true,
      // The menu bar's own place, which macOS keeps other windows out of.
      enableLargerThanScreen: true,
      // The first click on it is already one for a button, though oren is behind.
      acceptFirstMouse: true,
      // A panel takes clicks, and the keyboard, without bringing oren forward.
      ...(isMac ? { type: "panel" } : {}),
      webPreferences: { preload: this.#page.preloadPath, contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false },
    });
    this.#window = window;
    window.setAlwaysOnTop(true, isMac ? "status" : "pop-up-menu");
    window.setContentProtection(hiddenFromSharing);
    this.#showOnEverySpace(window);
    if (isMac) this.#hearPointer(window);
    // It had the keyboard, and somebody went on elsewhere.
    window.on("blur", () => this.send(NOTCH_CHANNELS.pressElsewhere));
    // The page an agent asks the person to open, in their own browser.
    window.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
      return { action: "deny" };
    });
    window.webContents.on("will-navigate", (event) => event.preventDefault());
    // Opened again at once it would most likely crash again, for ever.
    window.webContents.on("render-process-gone", () => this.close());
    void window.loadURL(this.#page.url);
  }

  close(): void {
    this.#live?.destroy();
    this.#window = null;
    this.#drawn = null;
    this.#isPointerOver = false;
  }

  /** Another screen, or the same one in another shape. */
  move(placed: Placed): void {
    this.#placed = placed;
    const window = this.#live;
    if (!window) return;
    this.#showOnEverySpace(window);
    if (this.#drawn) this.fit(this.#drawn.size, this.#drawn.room);
  }

  /** `room` is what `size` needs on its way there; null puts the window away. */
  fit(size: Size, room: Size | null): void {
    this.#drawn = room && { size, room };
    const window = this.#live;
    if (!window) return;
    if (!room) return window.hide();
    window.setBounds(boundsFor(this.#placed, isMac ? MAC_SIZE : room));
    if (!window.isVisible()) window.showInactive();
    // What it is going to be, not what it is: a pointer on a part that is on its way out is off it already.
    if (isMac) this.#native.setDrawn(window.getNativeWindowHandle(), size.width, size.height);
  }

  takeKeyboard(on: boolean): void {
    const window = this.#live;
    if (!window) return;
    window.setFocusable(on);
    if (on) window.focus();
    else window.blur();
  }

  hideFromSharing(on: boolean): void {
    this.#live?.setContentProtection(on);
  }

  send(channel: string, payload?: unknown): void {
    this.#live?.webContents.send(channel, payload);
  }

  /** Beside a full-screen app the notch is free. Without a notch this would be over somebody's film. */
  #showOnEverySpace(window: BrowserWindow): void {
    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: this.#placed.place.kind === "notch", skipTransformProcessType: true });
  }

  /** Chromium drops the pointer's moves over a window that isn't in front, so they are brought to it. */
  #hearPointer(window: BrowserWindow): void {
    this.#native.watchPointer(window.getNativeWindowHandle(), (what, x, y) => {
      if (window.isDestroyed()) return;
      if (what === "press") return this.send(NOTCH_CHANNELS.pressElsewhere);
      const isOver = what === "move";
      window.webContents.sendInputEvent({ type: isOver ? "mouseMove" : "mouseLeave", x: Math.round(x), y: Math.round(y) });
      if (isOver === this.#isPointerOver) return;
      this.#isPointerOver = isOver;
      this.send(NOTCH_CHANNELS.pointer, isOver);
    });
  }
}
