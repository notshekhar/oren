/**
 * The icon oren wears while it runs, picked in Settings → Appearance.
 *
 * Only the running app's: the bundle keeps its own, since changing a file in
 * it breaks its signature. The window says which picture, as it knows the
 * theme; the last one is kept so a start doesn't show another icon first.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import type { Settings } from "../store/settings.js";

const SETTING = "window.appIcon";

export interface AppIconOptions {
  /** The renderer's pictures, `<name>.png`. */
  readonly folder: string;
  readonly settings: Pick<Settings, "get" | "set">;
  /** Shows a picture by its path; null is the app's own icon. */
  readonly show: (path: string | null) => void;
}

export class AppIcon {
  readonly #options: AppIconOptions;
  #shown: string | null = null;

  constructor(options: AppIconOptions) {
    this.#options = options;
  }

  /** The picture picked last, by its path; null for the app's own icon. */
  get path(): string | null {
    return this.#pathOf(this.#options.settings.get<string>(SETTING) ?? null);
  }

  /** Puts on the icon picked last. */
  start(): void {
    this.#show(this.path);
  }

  set(picture: string | null): void {
    const path = this.#pathOf(picture);
    this.#options.settings.set(SETTING, path && picture ? picture : undefined);
    this.#show(path);
  }

  #show(path: string | null): void {
    if (path === this.#shown) return;
    this.#shown = path;
    this.#options.show(path);
  }

  /** Null as well for a name that is not one of the pictures. */
  #pathOf(picture: string | null): string | null {
    if (!picture || !/^[a-z0-9-]+$/.test(picture)) return null;
    const path = join(this.#options.folder, `${picture}.png`);
    return existsSync(path) ? path : null;
  }
}
