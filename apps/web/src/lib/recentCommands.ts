/**
 * The `/` commands the person picked last, newest first, so the menu can open
 * on them. Kept in localStorage: a habit of this window's person, not a fact
 * about any thread.
 */
const KEY = "oren.recentCommands";
/** More than the menu shows, as an agent may not have some of them. */
const KEPT = 12;

export function recentCommands(): readonly string[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((name): name is string => typeof name === "string") : [];
  } catch {
    return [];
  }
}

export function rememberCommand(name: string): void {
  const next = [name, ...recentCommands().filter((other) => other !== name)].slice(0, KEPT);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage is full or off: the menu keeps its usual order.
  }
}
