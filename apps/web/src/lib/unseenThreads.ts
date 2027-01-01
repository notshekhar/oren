/**
 * Threads whose turn finished while you weren't looking: the sidebar marks
 * them until you open them, the way Delta does, with what the agent said last.
 * One that failed keeps why.
 *
 * "Looking" means the window is focused and the thread is the one open. A turn
 * you stopped yourself is not news. Kept across launches (localStorage).
 */
import { useSyncExternalStore } from "react";

import { loopSessionIdFor } from "../loop/handlers/dispatch";
import { onLoopEvent } from "../loop/transport";
import { plainError } from "./plainError";
import { plainLine } from "./plainLine";

/** How the turn you haven't seen ended; `failure` says why it failed, when it did. */
export interface UnseenTurn {
  readonly failure: string | null;
  /** What the agent said last, on one line; empty when it said nothing, or an older oren didn't tell. */
  readonly reply: string;
}

const KEY = "oren.unseenThreads";
const FINISHED: UnseenTurn = { failure: null, reply: "" };
/** More than the two lines a row has room for, however wide the sidebar is. */
const REPLY_MAX = 240;
const UNKNOWN_FAILURE = "The last turn failed";
let unseen: ReadonlyMap<string, UnseenTurn> = read();
const listeners = new Set<() => void>();
/** The error each running turn has reported: a turn says why before it says it ended. */
const errors = new Map<string, string>();

/** Older orens kept a list of ids, all of them finished, or for each id its failure or null. */
function unseenTurnFrom(value: unknown): UnseenTurn {
  if (typeof value === "string") return { ...FINISHED, failure: value };
  const { failure, reply } = (value ?? {}) as { failure?: unknown; reply?: unknown };
  return { failure: typeof failure === "string" ? failure : null, reply: typeof reply === "string" ? reply : "" };
}

function read(): ReadonlyMap<string, UnseenTurn> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(value)) return new Map(value.map((id) => [String(id), FINISHED]));
    return new Map(Object.entries(value as Record<string, unknown>).map(([id, turn]) => [id, unseenTurnFrom(turn)]));
  } catch {
    return new Map();
  }
}

function commit(next: ReadonlyMap<string, UnseenTurn>): void {
  unseen = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(next)));
  } catch {
    // Storage full or unavailable: the mark still shows this session.
  }
  for (const listener of listeners) listener();
}

/** Where the window is now: the route is in the hash or in the path, by which history the router uses. */
export function currentPath(): string {
  return window.location.hash.replace(/^#/, "") || window.location.pathname;
}

/** The loop session of the thread a route opens (`/<env>/<threadId>`). */
export function sessionIdAt(path: string): string | null {
  const [, environment, threadId] = path.split("/");
  if (!environment || !threadId || environment === "settings") return null;
  return loopSessionIdFor(decodeURIComponent(threadId));
}

function looking(sessionId: string): boolean {
  return document.hasFocus() && sessionIdAt(currentPath()) === sessionId;
}

/** Takes the marks off these threads. */
export function markThreadsSeen(sessionIds: readonly string[]): void {
  if (!sessionIds.some((id) => unseen.has(id))) return;
  const next = new Map(unseen);
  for (const id of sessionIds) next.delete(id);
  commit(next);
}

function markSeenAt(path: string): void {
  const sessionId = document.hasFocus() ? sessionIdAt(path) : null;
  if (sessionId) markThreadsSeen([sessionId]);
}

function noteTurnEnd(sessionId: string, { outcome, reply }: { outcome?: unknown; reply?: unknown }): void {
  const error = errors.get(sessionId);
  errors.delete(sessionId);
  if (outcome === undefined || outcome === "cancelled" || looking(sessionId)) return;
  const failure = outcome === "error" ? (error ?? UNKNOWN_FAILURE) : null;
  const said = typeof reply === "string" ? plainLine(reply, REPLY_MAX) : "";
  commit(new Map([...unseen, [sessionId, { failure, reply: said }]]));
}

let installed = false;
/**
 * `onNavigate` is the router history's own subscription: it hears every
 * route change — the router's pushState, which fires no DOM event, and the
 * back button — so nothing has to poll the URL. It passes on the path it goes
 * to, because it calls before the window's own location has changed.
 */
export function installUnseenThreads(onNavigate: (listener: (path: string) => void) => unknown): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  onLoopEvent((event) => {
    const part = event.part as { type?: unknown; data?: unknown } | null;
    if (part?.type === "error") {
      const message = (part.data as { message?: unknown } | undefined)?.message;
      if (typeof message === "string") errors.set(event.sessionId, plainError(message));
      return;
    }
    if (part?.type !== "session-status") return;
    const status = part.data as { change?: unknown; running?: unknown; outcome?: unknown; reply?: unknown } | undefined;
    if (status?.change !== "running") return;
    if (status.running === true) errors.delete(event.sessionId);
    else noteTurnEnd(event.sessionId, status);
  });
  onNavigate(markSeenAt);
  window.addEventListener("focus", () => markSeenAt(currentPath()));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** How the thread's unseen turn ended; null when there is nothing new in it. */
export function useUnseenTurn(sessionId: string): UnseenTurn | null {
  return useSyncExternalStore(subscribe, () => unseen.get(sessionId) ?? null, () => null);
}

export function useThreadUnseen(sessionId: string): boolean {
  return useUnseenTurn(sessionId) !== null;
}

/** Whether any of these threads has a turn you haven't seen. */
export function useAnyThreadUnseen(sessionIds: readonly string[]): boolean {
  return useSyncExternalStore(subscribe, () => sessionIds.some((id) => unseen.has(id)), () => false);
}

/** How many of these threads failed without you having seen it. */
export function useUnseenFailures(sessionIds: readonly string[]): number {
  return useSyncExternalStore(subscribe, () => sessionIds.filter((id) => unseen.get(id)?.failure != null).length, () => 0);
}
