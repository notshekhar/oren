/** Which screen the notch is on, where on it, and how large its window is there. */
import type { Display, Rectangle } from "electron";

import type { NotchPlace, NotchSettings, Size } from "./protocol.js";

/** A Mac's own notch, as native/notch.mm measures it. */
export interface MacNotch {
  /** The same number as Electron's display id. */
  readonly displayId: number;
  readonly width: number;
  readonly height: number;
}

type Screen = Pick<Display, "id" | "bounds" | "workArea">;

export interface Placed {
  readonly place: NotchPlace;
  readonly screen: Screen;
}

/** What the menu bar of a Mac without a notch measures, for when it hides itself and so has no height. */
const MENU_BAR_HEIGHT = 24;
const PILL_HEIGHT = 34;
/** Between the pill and the top of the screen. */
const PILL_GAP = 10;

/** A screen with a notch has it, whichever is the main one. */
export function placeOn(screens: readonly Screen[], primary: Screen, notches: readonly MacNotch[], platform: NodeJS.Platform, { stays }: Pick<NotchSettings, "stays">): Placed {
  if (platform !== "darwin") return { screen: primary, place: { kind: "pill", notchWidth: 0, height: PILL_HEIGHT, stays } };
  for (const { displayId, width, height } of notches) {
    const screen = screens.find(({ id }) => id === displayId);
    if (screen) return { screen, place: { kind: "notch", notchWidth: width, height, stays: true } };
  }
  const height = Math.max(primary.workArea.y - primary.bounds.y, MENU_BAR_HEIGHT);
  return { screen: primary, place: { kind: "bar", notchWidth: 0, height, stays: true } };
}

/** Hangs from the middle of the top edge. Never wider or taller than its screen. */
export function boundsFor({ place, screen: { bounds, workArea } }: Placed, size: Size): Rectangle {
  const top = place.kind === "pill" ? workArea.y + PILL_GAP : bounds.y;
  const width = Math.min(Math.ceil(size.width), bounds.width);
  const height = Math.min(Math.ceil(size.height), bounds.y + bounds.height - top);
  return { x: Math.round(bounds.x + (bounds.width - width) / 2), y: top, width, height };
}
