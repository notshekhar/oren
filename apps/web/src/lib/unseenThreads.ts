/**
 * Threads whose turn finished while you weren't looking: the sidebar marks
 * them until you open them, the way Delta does. One that failed keeps why.
 *
 * "Looking" means the window is focused and the thread is the one open. A turn
 * you stopped yourself is not news. Kept across launches (localStorage).
 */
import { useSyncExternalStore } from "react";

import { loopSessionIdFor } from "../loop/handlers/dispatch";
import { onLoopEvent } from "../loop/transport";

/** How the turn you haven't seen ended; `failure` says why it failed, when it did. */
export interface UnseenTurn {
  readonly failure: string | null;
}

const KEY = "oren.unseenThreads";
const FINISHED: UnseenTurn = { failure: null };
const UNKNOWN_FAILURE = "The last turn failed";
let unseen: ReadonlyMap<string, UnseenTurn> = read();
const listeners = new Set<() => void>();
/** The error each running turn has reported: a turn says why before it says it ended. */
const errors = new Map<string, string>();

/** Older oren kept a list of ids, all of them finished; now each id has its failure, or null. */
function read(): ReadonlyMap<string, UnseenTurn> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(value)) return new Map(value.map((id) => [String(id), FINISHED]));
    return new Map(
      Object.entries(value as Record<string, unknown>).map(([id, failure]) => [
        id,
        typeof failure === "string" ? { failure } : FINISHED,
      ]),
    );
  } catch {
    return new Map();
  }
}

function commit(next: ReadonlyMap<string, UnseenTurn>): void {
  unseen = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...next].map(([id, { failure }]) => [id, failure]))));
  } catch {
    // Storage full or unavailable: the mark still shows this session.
  }
  for (const listener of listeners) listener();
}

/** The loop session of the thread on screen, from the route (`#/<env>/<threadId>`). */
function openSessionId(): string | null {
  const path = window.location.hash.replace(/^#/, "") || window.location.pathname;
  const [, environment, threadId] = path.split("/");
  if (!environment || !threadId || environment === "settings") return null;
  return loopSessionIdFor(decodeURIComponent(threadId));
}

function looking(sessionId: string): boolean {
  return document.hasFocus() && openSessionId() === sessionId;
}

/** Takes the marks off these threads. */
export function markThreadsSeen(sessionIds: readonly string[]): void {
  if (!sessionIds.some((id) => unseen.has(id))) return;
  const next = new Map(unseen);
  for (const id of sessionIds) next.delete(id);
  commit(next);
}

function markOpenSeen(): void {
  const sessionId = document.hasFocus() ? openSessionId() : null;
  if (sessionId) markThreadsSeen([sessionId]);
}

function noteTurnEnd(sessionId: string, outcome: unknown): void {
  const error = errors.get(sessionId);
  errors.delete(sessionId);
  if (outcome === undefined || outcome === "cancelled" || looking(sessionId)) return;
  const failure = outcome === "error" ? (error ?? UNKNOWN_FAILURE) : null;
  commit(new Map([...unseen, [sessionId, { failure }]]));
}

let installed = false;
/**
 * `onNavigate` is the router history's own subscription: it hears every
 * route change — the router's pushState, which fires no DOM event, and the
 * back button — so nothing has to poll the URL.
 */
export function installUnseenThreads(onNavigate: (listener: () => void) => unknown): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  onLoopEvent((event) => {
    const part = event.part as { type?: unknown; data?: unknown } | null;
    if (part?.type === "error") {
      const message = (part.data as { message?: unknown } | undefined)?.message;
      if (typeof message === "string") errors.set(event.sessionId, message);
      return;
    }
    if (part?.type !== "session-status") return;
    const status = part.data as { change?: unknown; running?: unknown; outcome?: unknown } | undefined;
    if (status?.change !== "running") return;
    if (status.running === true) errors.delete(event.sessionId);
    else noteTurnEnd(event.sessionId, status.outcome);
  });
  onNavigate(markOpenSeen);
  window.addEventListener("focus", markOpenSeen);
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
