/**
 * Hears the mouse being pressed outside oren, which is how every drag into it
 * begins (apps/web lib/embeddedPages.ts says why that matters). Only macOS
 * needs it: there a file can be dragged out of a Finder window that never comes
 * to the front, so oren's window isn't told that anything happened.
 */
import { loadAddon } from "@oren/packaging/loadAddon";

/** native/presses.mm, as Node sees it. */
interface PressesAddon {
  start(onPress: () => void): void;
}

/** `addonPath` is where build.ts put native/presses.mm. */
export function watchPressesElsewhere(addonPath: string, onPress: () => void): void {
  if (process.platform !== "darwin") return;
  try {
    loadAddon<PressesAddon>(addonPath).start(onPress);
  } catch (error) {
    console.error(`[oren drops] can't hear presses in other apps: ${String(error)}`);
  }
}
