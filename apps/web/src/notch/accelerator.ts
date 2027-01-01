/** A shortcut that works in every app, as it is pressed, as Electron takes it ("Alt+Shift+Space") and as it is shown. */

type Pressed = Pick<KeyboardEvent, "code" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey">;

/** By the key's place, as ⌥ changes what it types. */
const NAMED: Readonly<Record<string, string>> = {
  Space: "Space",
  Enter: "Return",
  Tab: "Tab",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
};

function keyOf(code: string): string | null {
  const letter = /^(?:Key|Digit)(.)$/.exec(code)?.[1];
  if (letter) return letter;
  return /^F\d{1,2}$/.test(code) ? code : (NAMED[code] ?? null);
}

/** Null until a key is pressed with ⌘, ⌃ or ⌥: without one it would take that key from every app. */
export function acceleratorOf({ code, altKey, ctrlKey, metaKey, shiftKey }: Pressed): string | null {
  const key = keyOf(code);
  if (!key || !(altKey || ctrlKey || metaKey)) return null;
  return [ctrlKey && "Control", altKey && "Alt", shiftKey && "Shift", metaKey && "Super", key].filter(Boolean).join("+");
}

const MAC_SYMBOLS: Readonly<Record<string, string>> = { Control: "⌃", Alt: "⌥", Shift: "⇧", Super: "⌘" };
const WINDOWS_NAMES: Readonly<Record<string, string>> = { Control: "Ctrl", Super: "Win" };

export function shownAccelerator(accelerator: string, platform: string): string {
  const keys = accelerator.split("+");
  if (platform !== "darwin") return keys.map((key) => WINDOWS_NAMES[key] ?? key).join(" + ");
  return keys.map((key) => MAC_SYMBOLS[key] ?? ` ${key}`).join("").trim();
}
