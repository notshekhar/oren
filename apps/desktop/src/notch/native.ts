/** What only macOS can say: how large its notch is, and where the pointer is over what is drawn around it (native/notch.mm). */
import { loadAddon } from "@oren/packaging/loadAddon";

import type { MacNotch } from "./place.js";

export interface NotchNative {
  notches(): readonly MacNotch[];
  /** `press`: the mouse was pressed anywhere else, oren's own windows too. */
  watchPointer(windowHandle: Buffer, onPointer: (what: "move" | "leave" | "press", x: number, y: number) => void): void;
  /** How much of a watched window is drawn on, from the middle of its top edge. The rest lets the pointer through. */
  setDrawn(windowHandle: Buffer, width: number, height: number): void;
}

/** Elsewhere there is no notch, and the page hears the pointer by itself. */
const NONE: NotchNative = { notches: () => [], watchPointer: () => {}, setDrawn: () => {} };

/** `addonPath` is where build.ts put native/notch.mm. */
export function openNotchNative(addonPath: string): NotchNative {
  if (process.platform !== "darwin") return NONE;
  try {
    return loadAddon<NotchNative>(addonPath);
  } catch (error) {
    console.error(`[oren notch] can't see this Mac's notch: ${String(error)}`);
    return NONE;
  }
}
