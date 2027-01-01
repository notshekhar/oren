/** The shapes the pictures come in. */
import type { Box, Size } from "./app";

/** oren's title bar, which on a Mac has the window's three buttons in it. */
const TITLE_BAR = 34;
/** The width of a phone's column on the page. */
export const PHONE_WIDTH = 350;

export interface Frame {
  /** Ends the picture's name. */
  readonly suffix: string;
  readonly window: Size;
  /** The part of the window that is in the picture. */
  readonly clip: Box;
  /** Whether what the top edge would cut through is left out. */
  readonly startsWhole: boolean;
}

export const wholeWindow = (width: number, height: number): Frame => ({ suffix: "", window: { width, height }, clip: { x: 0, y: 0, width, height }, startsWhole: false });

/** The chat alone. The title bar has no room for a title when it is this narrow, so it stays out. */
export const chatOnly = (width: number, height: number, suffix = ""): Frame => ({ suffix, window: { width, height: height + TITLE_BAR }, clip: { x: 0, y: TITLE_BAR, width, height }, startsWhole: true });

export const phone = (height: number): Frame => chatOnly(PHONE_WIDTH, height, "-phone");

export const part = (window: Size, clip: Box, suffix = ""): Frame => ({ suffix, window, clip, startsWhole: false });
