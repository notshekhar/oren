/**
 * The picked icon on oren.app itself, so the Dock and Finder keep showing it
 * while oren is closed. macOS only.
 *
 * It is the icon a person can paste in Finder's Get Info: a hidden file beside
 * `Contents`, outside what the signature covers. MEASURED on macOS 27: the app
 * still starts, is valid, and meets the requirement its permissions are held
 * against. Only `codesign --strict` objects, which is for building.
 *
 * An update replaces the whole bundle, icon included, so every start asks again.
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

import type { Settings } from "../store/settings.js";

const run = promisify(execFile);

/** What the bundle wears now: it can't be read back from the icon file. */
const SETTING = "window.bundleIcon";

/** Finder's name for a folder's own icon; it does end in a carriage return. */
const ICON_FILE = "Icon\r";

/** AppKit through osascript: off oren's main thread, and no add-on for one call. */
const SET_ICON = `
ObjC.import("AppKit");
function run([bundle, picture]) {
  const image = picture ? $.NSImage.alloc.initWithContentsOfFile(picture) : $();
  // No image would take the icon off instead.
  if (picture && image.isNil()) throw new Error("the picture can't be read");
  const workspace = $.NSWorkspace.sharedWorkspace;
  if (!workspace.setIconForFileOptions(image, bundle, 0)) throw new Error("macOS refused the icon");
  workspace.noteFileSystemChanged(bundle);
}`;

export interface BundleIconOptions {
  /** The path of oren.app. */
  readonly bundle: string;
  readonly settings: Pick<Settings, "get" | "set">;
}

export class BundleIcon {
  readonly #options: BundleIconOptions;
  /** One change at a time, so the last one picked is the one that stays. */
  #last: Promise<void> = Promise.resolve();

  constructor(options: BundleIconOptions) {
    this.#options = options;
  }

  /** Wears a picture by its path; null is the icon oren was built with. */
  wear(picture: string | null): Promise<void> {
    const change = this.#last.then(() => this.#change(picture));
    this.#last = change.catch(() => undefined);
    return change;
  }

  async #change(picture: string | null): Promise<void> {
    const { bundle, settings } = this.#options;
    const worn = existsSync(join(bundle, ICON_FILE)) ? (settings.get<string>(SETTING) ?? null) : null;
    if (picture === worn) return;
    await run("/usr/bin/osascript", ["-l", "JavaScript", "-e", SET_ICON, bundle, ...(picture ? [picture] : [])]);
    settings.set(SETTING, picture ?? undefined);
  }
}
