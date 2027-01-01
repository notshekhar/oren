/** The notch's settings: kept in oren's database, and among the ones its settings tools can change. */
import type { AppSetting } from "../core/settingsCatalog.js";
import type { Settings } from "../store/settings.js";
import type { NotchSettings } from "./protocol.js";

/** Not ⌥ Space: Raycast, ChatGPT and others take that one. */
const DEFAULT_SHORTCUT = process.platform === "darwin" ? "Alt+Shift+Space" : "Control+Alt+Space";

/** Nobody has used it on Windows or Linux yet: there it waits to be turned on. */
const IS_TRIED_HERE = process.platform === "darwin";

interface Kept<T> {
  readonly key: string;
  readonly standard: T;
  readonly description: string;
}

const SETTINGS: { readonly [Name in keyof NotchSettings]: Kept<NotchSettings[Name]> } = {
  on: { key: "notch.on", standard: IS_TRIED_HERE, description: "Notch: shows what the agents are doing at the top of the screen, and lets the person answer them there." },
  cards: { key: "notch.cards", standard: true, description: "Notch: questions and finished threads open by themselves while oren is in the background." },
  hiddenFromSharing: { key: "notch.hiddenFromSharing", standard: true, description: "Notch: kept out of screen shares and recordings, where the system allows it." },
  menuBarIcon: { key: "notch.menuBarIcon", standard: true, description: "Notch, on macOS: oren's icon in the menu bar, which opens the list of threads." },
  stays: { key: "notch.stays", standard: false, description: "Notch, on Windows and Linux: there even while nothing happens." },
  keepsRunning: { key: "notch.keepsRunning", standard: true, description: "Notch, on Windows and Linux: oren goes on when its window is closed, with an icon near the clock." },
  shortcut: { key: "notch.shortcut", standard: DEFAULT_SHORTCUT, description: 'Notch: the shortcut that starts a new job from any app, like "Alt+Shift+Space". Empty for none.' },
};

const NAMES = Object.keys(SETTINGS) as (keyof NotchSettings)[];

export class NotchSettingsStore {
  readonly #settings: Pick<Settings, "get" | "set">;
  onChange: () => void = () => {};

  constructor(settings: Pick<Settings, "get" | "set">) {
    this.#settings = settings;
  }

  get current(): NotchSettings {
    return Object.fromEntries(NAMES.map((name) => [name, this.#settings.get(SETTINGS[name].key) ?? SETTINGS[name].standard])) as unknown as NotchSettings;
  }

  /** Takes only what it knows, of the kind it should be. */
  save(changes: Partial<NotchSettings>): void {
    for (const name of NAMES) {
      const value = changes[name];
      if (typeof value === typeof SETTINGS[name].standard) this.#settings.set(SETTINGS[name].key, value);
    }
    this.onChange();
  }

  get appSettings(): AppSetting[] {
    return NAMES.map((name) => ({
      key: SETTINGS[name].key,
      type: typeof SETTINGS[name].standard === "string" ? "string" : "boolean",
      description: SETTINGS[name].description,
      value: () => this.current[name],
      set: (value) => this.save({ [name]: value }),
    }));
  }
}
