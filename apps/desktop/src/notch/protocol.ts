/**
 * What the shell and the notch's page say to each other. The page
 * (apps/web/src/notch) imports these types, so nothing here may need Node or
 * Electron.
 */
import type { Prompt } from "../core/prompts.js";

export type { UncommittedRepo } from "../workspace/git/uncommitted.js";

export const NOTCH_CHANNELS = {
  /** To the page. */
  state: "oren:notch.state",
  summon: "oren:notch.summon",
  pressElsewhere: "oren:notch.pressElsewhere",
  /** macOS: whether the pointer is on the notch. */
  pointer: "oren:notch.pointer",
  settingsChanged: "oren:notch.settingsChanged",
  /** To oren's own window: these threads were seen in the notch. */
  seen: "oren:notch.seen",
  /** From the page. */
  ready: "oren:notch.ready",
  fit: "oren:notch.fit",
  takeKeyboard: "oren:notch.takeKeyboard",
  copied: "oren:notch.copied",
  quiet: "oren:notch.quiet",
  forget: "oren:notch.forget",
  commit: "oren:notch.commit",
  uncommitted: "oren:notch.uncommitted",
  commitIn: "oren:notch.commitIn",
  openThread: "oren:notch.openThread",
  openOren: "oren:notch.openOren",
  /** From the popup under the menu bar icon (menu.ts), which is the same page. */
  fitMenu: "oren:notch.fitMenu",
  closeMenu: "oren:notch.closeMenu",
  /** From oren's own window. */
  showing: "oren:notch.showing",
  settings: "oren:notch.settings",
  saveSettings: "oren:notch.saveSettings",
} as const;

/** What every thread in the notch is drawn with. */
export interface NotchThread {
  readonly id: string;
  readonly title: string;
  /** The project folder's name. */
  readonly project: string;
  readonly agentId: string;
  /** The computer it runs on, when that is another one. */
  readonly machine?: string;
}

export interface WorkingThread extends NotchThread {
  readonly startedAt: number;
  /** What its agent is doing right now, in a few words. */
  readonly doing: string;
}

export interface AskingThread extends NotchThread {
  readonly prompt: Prompt;
}

export interface ChangedFile {
  readonly path: string;
  readonly additions: number;
  readonly deletions: number;
}

export interface FinishedThread extends NotchThread {
  readonly endedAt: number;
  readonly failed: boolean;
  /** What the agent said last. */
  readonly reply: string;
  /** What the turn changed, once that is known. */
  readonly files: readonly ChangedFile[];
  /** It stopped at its agent's usage limit; `resetAt` when the agent said until when. */
  readonly limit?: { readonly resetAt: number | null };
}

/** Where the notch is drawn. */
export interface NotchPlace {
  /** `notch`: around a Mac's own. `bar`: in the menu bar of a Mac without one. `pill`: below the top edge, where there is no menu bar. */
  readonly kind: "notch" | "bar" | "pill";
  /** The Mac's own notch, which covers whatever is drawn behind it; 0 without one. */
  readonly notchWidth: number;
  /** The height of the closed notch. */
  readonly height: number;
  /** Whether it is there while nothing happens. */
  readonly stays: boolean;
}

export interface NotchState {
  /** Oldest first: that is the one to answer. */
  readonly asking: readonly AskingThread[];
  readonly working: readonly WorkingThread[];
  /** Latest first; until the person has seen them. */
  readonly finished: readonly FinishedThread[];
  /** How many threads the person gave something to do today. */
  readonly today: number;
  /** Whether cards may open by themselves now. */
  readonly mayOpen: boolean;
  /** No cards until then; null when they come as usual. */
  readonly quietUntil: number | null;
  readonly place: NotchPlace;
}

/** What the person asked for with the shortcut or the tray: the list, or a new job. */
export type Summons = "list" | "new";

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface NotchSettings {
  readonly on: boolean;
  /** Questions and finished threads open by themselves. */
  readonly cards: boolean;
  /** Kept out of screen shares and recordings. */
  readonly hiddenFromSharing: boolean;
  /** macOS: oren's icon in the menu bar. Elsewhere it is always there, as the way to quit. */
  readonly menuBarIcon: boolean;
  /** Windows and Linux: there even while nothing happens. */
  readonly stays: boolean;
  /** Windows and Linux: oren goes on when its window is closed. */
  readonly keepsRunning: boolean;
  /** As Electron writes shortcuts ("Alt+Shift+Space"); empty for none. */
  readonly shortcut: string;
}

export interface NotchSettingsView {
  readonly settings: NotchSettings;
  /** The shortcut could not be had: another app uses it, or it isn't one. */
  readonly shortcutIsTaken: boolean;
  readonly platform: NodeJS.Platform;
}

/** What the page's address ends in when it is the popup under the menu bar icon. */
export const MENU_HASH = "#menu";
