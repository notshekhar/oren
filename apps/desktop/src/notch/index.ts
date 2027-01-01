/**
 * oren at the top of the screen: what the agents are doing, and a card when one
 * of them asks something or is done. Around a Mac's notch, in the menu bar of
 * a Mac without one, and a pill below the top edge elsewhere.
 *
 * The page (apps/web/src/notch) draws it and decides what is open; this keeps
 * its window, follows the threads and does what only the shell can.
 */
import { clipboard, ipcMain, screen } from "electron";

import { NotchMenu } from "./menu.js";
import { openNotchNative, type NotchNative } from "./native.js";
import { placeOn, type Placed } from "./place.js";
import { NOTCH_CHANNELS, type NotchSettings, type NotchSettingsView, type NotchState, type Size, type Summons } from "./protocol.js";
import type { NotchRest } from "./rest.js";
import { NotchSettingsStore } from "./settings.js";
import { NotchShortcut } from "./shortcut.js";
import { NotchThreads, type NotchThreadsDeps } from "./threads.js";
import { NotchTray } from "./tray.js";
import { NotchWindow, type NotchPage } from "./window.js";

export interface OrenNotchDeps {
  readonly settings: NotchSettingsStore;
  readonly page: NotchPage;
  readonly addonPath: string;
  readonly iconPath: () => string;
  /** One colour on nothing, for macOS to paint like the rest of its menu bar. */
  readonly menuBarIconPath: string;
  readonly call: NotchThreadsDeps["call"];
  readonly machineName: NotchThreadsDeps["machineName"];
  /** oren's own window is in front: what it shows needs no card. */
  readonly isOrenInFront: () => boolean;
  /** Not while oren's story plays over the desktop. */
  readonly mayBeSeen: () => boolean;
  /** `onChanges`: with what its last turn changed beside it. */
  readonly openThread: (sessionId: string, onChanges: boolean) => void;
  readonly openOren: () => void;
  /** Commits these files, or throws saying why not. */
  readonly commit: (sessionId: string, files: readonly string[], message: string) => Promise<void>;
  /** What it says while nothing runs. */
  readonly rest: NotchRest;
  readonly tellWindow: (channel: string, payload: unknown) => void;
  readonly quit: () => void;
}

/** More than this is a file, not a thing to ask about. */
const MOST_COPIED = 20_000;

/** A Wayland desktop puts windows where it likes: there the system's own notifications do this. */
const canPlaceWindows = process.platform !== "linux" || (process.env["XDG_SESSION_TYPE"] ?? "x11") === "x11";
const isMac = process.platform === "darwin";

export class OrenNotch {
  readonly #deps: OrenNotchDeps;
  readonly #threads: NotchThreads;
  readonly #shortcut = new NotchShortcut(() => this.#summon("new"));
  readonly #tray: NotchTray;
  /** macOS: under the icon. Elsewhere the icon opens the list in the pill. */
  readonly #menu: NotchMenu;
  #native: NotchNative | null = null;
  #window: NotchWindow | null = null;
  #placed: Placed | null = null;
  #quietUntil: number | null = null;
  #quietTimer: ReturnType<typeof setTimeout> | undefined;
  /** The thread oren's own window is on. */
  #shown: string | null = null;
  #isStarted = false;

  constructor(deps: OrenNotchDeps) {
    this.#deps = deps;
    this.#threads = new NotchThreads({ call: deps.call, machineName: deps.machineName, onChange: () => this.#threadsChanged() });
    this.#menu = new NotchMenu(deps.page);
    const showList = () => this.#summon("list");
    this.#tray = new NotchTray({
      iconPath: isMac ? () => deps.menuBarIconPath : deps.iconPath,
      press: isMac ? (icon) => this.#menu.toggle(icon) : showList,
      approach: () => this.#menu.prepare(),
      showList,
      openOren: deps.openOren,
      quit: deps.quit,
    });
    deps.settings.onChange = () => this.#settingsChanged();
  }

  /** Goes to `connectCore` and `connectMachines`, to hear of threads. */
  get tap(): NotchThreads["tap"] {
    return this.#threads.tap;
  }

  /** Whether its cards say now what a system notification would say as well. */
  get speaks(): boolean {
    return this.#window?.isOpen === true && this.#deps.settings.current.cards && !this.#deps.isOrenInFront();
  }

  /** Windows and Linux: whether oren goes on without its window. */
  get keepsRunning(): boolean {
    const { on, keepsRunning } = this.#deps.settings.current;
    return on && keepsRunning && canPlaceWindows;
  }

  start(): void {
    this.#isStarted = true;
    this.#native = openNotchNative(this.#deps.addonPath);
    this.#listen();
    const replace = () => this.#place();
    screen.on("display-added", replace);
    screen.on("display-removed", replace);
    screen.on("display-metrics-changed", replace);
    this.#deps.rest.watchDays(() => this.#tell());
    this.#apply();
  }

  stop(): void {
    this.#isStarted = false;
    clearTimeout(this.#quietTimer);
    this.#threads.stop();
    this.#deps.rest.stop();
    this.#shortcut.release();
    this.#tray.show(false);
    this.#menu.close();
    this.#window?.close();
  }

  /** oren came to the front, or its story has ended. */
  lookAgain(): void {
    if (!this.#isStarted) return;
    this.#apply();
    this.#forgetShown();
    this.#tell();
  }

  get #settings(): NotchSettings {
    return this.#deps.settings.current;
  }

  get #settingsView(): NotchSettingsView {
    return { settings: this.#settings, shortcutIsTaken: this.#shortcut.isTaken, platform: process.platform };
  }

  #listen(): void {
    const { openThread, openOren, settings, tellWindow, rest } = this.#deps;
    ipcMain.on(NOTCH_CHANNELS.ready, () => this.#tell());
    ipcMain.on(NOTCH_CHANNELS.fit, (_event, size: Size, room: Size | null) => this.#window?.fit(size, room));
    ipcMain.on(NOTCH_CHANNELS.fitMenu, (_event, height: number) => this.#menu.fit(height));
    ipcMain.on(NOTCH_CHANNELS.closeMenu, () => this.#menu.close());
    ipcMain.on(NOTCH_CHANNELS.takeKeyboard, (_event, on: boolean) => this.#window?.takeKeyboard(on));
    ipcMain.on(NOTCH_CHANNELS.quiet, (_event, until: number | null) => this.#quiet(until));
    ipcMain.on(NOTCH_CHANNELS.forget, (_event, sessionIds: string[]) => {
      this.#threads.forget(sessionIds);
      tellWindow(NOTCH_CHANNELS.seen, sessionIds);
    });
    ipcMain.on(NOTCH_CHANNELS.openThread, (_event, sessionId: string, onChanges: boolean) => openThread(sessionId, onChanges));
    ipcMain.on(NOTCH_CHANNELS.openOren, () => openOren());
    ipcMain.on(NOTCH_CHANNELS.showing, (_event, sessionId: string | null) => {
      this.#shown = sessionId;
      this.#forgetShown();
    });
    ipcMain.handle(NOTCH_CHANNELS.copied, () => clipboard.readText().trim().slice(0, MOST_COPIED));
    ipcMain.handle(NOTCH_CHANNELS.commit, (_event, sessionId: string, message: string) => this.#commit(sessionId, message));
    ipcMain.handle(NOTCH_CHANNELS.uncommitted, () => rest.uncommitted());
    ipcMain.handle(NOTCH_CHANNELS.commitIn, (_event, folder: string, files: string[], message: string) => rest.commit(folder, files, message));
    ipcMain.handle(NOTCH_CHANNELS.settings, () => (canPlaceWindows ? this.#settingsView : null));
    ipcMain.handle(NOTCH_CHANNELS.saveSettings, (_event, changes: Partial<NotchSettings>) => settings.save(changes));
  }

  #settingsChanged(): void {
    if (!this.#isStarted) return;
    this.#apply();
    this.#place();
    this.#deps.tellWindow(NOTCH_CHANNELS.settingsChanged, this.#settingsView);
  }

  /** Brings the window, the shortcut and the tray in line with the settings. */
  #apply(): void {
    const { on, shortcut, hiddenFromSharing, menuBarIcon } = this.#settings;
    const isHere = on && canPlaceWindows && this.#deps.mayBeSeen();
    this.#shortcut.hold(isHere ? shortcut : "");
    this.#tray.show(isHere && (menuBarIcon || !isMac));
    this.#labelTray();
    if (!isHere) return this.#window?.close();
    this.#placed ??= this.#whereNow();
    this.#window ??= new NotchWindow(this.#deps.page, this.#native!, this.#placed);
    this.#window.open(hiddenFromSharing);
    this.#window.hideFromSharing(hiddenFromSharing);
  }

  #whereNow(): Placed {
    return placeOn(screen.getAllDisplays(), screen.getPrimaryDisplay(), this.#native?.notches() ?? [], process.platform, this.#settings);
  }

  #place(): void {
    this.#placed = this.#whereNow();
    this.#window?.move(this.#placed);
    this.#tell();
  }

  #summon(what: Summons): void {
    this.#window?.send(NOTCH_CHANNELS.summon, what);
  }

  #threadsChanged(): void {
    this.#forgetShown();
    this.#tell();
  }

  /** The person is looking at it in oren's own window. */
  #forgetShown(): void {
    if (this.#shown && this.#deps.isOrenInFront()) this.#threads.forget([this.#shown]);
  }

  #quiet(until: number | null): void {
    clearTimeout(this.#quietTimer);
    this.#quietUntil = until;
    if (until !== null) this.#quietTimer = setTimeout(() => this.#quiet(null), until - Date.now());
    this.#tell();
  }

  #commit(sessionId: string, message: string): Promise<void> {
    const thread = this.#threads.lists.finished.find(({ id }) => id === sessionId);
    if (!thread?.files.length) throw new Error("There is nothing to commit.");
    if (thread.machine) throw new Error(`It runs on ${thread.machine}. Commit it there.`);
    return this.#deps.commit(sessionId, thread.files.map(({ path }) => path), message);
  }

  #tell(): void {
    if (!this.#placed) return;
    this.#labelTray();
    const { lists } = this.#threads;
    const isAtRest = lists.asking.length + lists.working.length + lists.finished.length === 0;
    const state: NotchState = {
      ...lists,
      // Not counted for every word an agent says: it is only shown at rest.
      today: isAtRest ? this.#deps.rest.today : 0,
      mayOpen: this.#settings.cards && this.#quietUntil === null && !this.#deps.isOrenInFront(),
      quietUntil: this.#quietUntil,
      place: this.#placed.place,
    };
    this.#window?.send(NOTCH_CHANNELS.state, state);
    this.#menu.send(NOTCH_CHANNELS.state, state);
  }

  #labelTray(): void {
    const { asking, working, finished } = this.#threads.lists;
    const counts = [
      [asking.length, asking.length === 1 ? "asks you" : "ask you"],
      [working.length, "working"],
      [finished.length, "done"],
    ] as const;
    const said = counts.filter(([count]) => count > 0).map(([count, what]) => `${count} ${what}`);
    this.#tray.says(`oren: ${said.join(", ") || "nothing is running"}`, asking.length);
  }
}

