/** Whether the Older group is unfolded: shut to begin with, and remembered across launches (localStorage). */
import { useSyncExternalStore } from "react";

const KEY = "oren.sidebar.olderOpen";
let olderOpen = read();
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "true";
  } catch {
    return false;
  }
}

export function toggleOlder(): void {
  olderOpen = !olderOpen;
  try {
    localStorage.setItem(KEY, String(olderOpen));
  } catch {
    // Storage full or unavailable: the fold still holds this session.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOlderOpen(): boolean {
  return useSyncExternalStore(subscribe, () => olderOpen, () => false);
}
