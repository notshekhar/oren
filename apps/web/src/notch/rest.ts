/** What the notch offers while nothing runs: the threads to go on with, and what nobody has committed yet. */
import { useCallback, useEffect, useState } from "react";

import { call, loopNotch, type UncommittedRepo } from "./bridge";

/** A `session.list` row, as much of it as this reads. */
export interface RecentRow {
  readonly id: string;
  readonly name?: string;
  readonly firstUserMessage?: string;
  readonly provider: string;
  readonly lastProvider?: string;
  readonly lastPromptAt: number;
  readonly running: boolean;
  readonly btw?: unknown;
  readonly threadKind?: string;
}

export interface RecentThread {
  readonly id: string;
  readonly title: string;
  readonly agentId: string;
  readonly at: number;
}

export interface Rest {
  readonly threads: readonly RecentThread[];
  readonly repos: readonly UncommittedRepo[];
}

const MOST_THREADS = 3;
/** Some of them are helpers or run, and are left out. */
const THREADS_READ = 20;
/** The pointer often only passes over, and looking through the folders starts a git for each. */
const FRESH_MS = 5_000;

/** The person's own, the latest first. The pinned and the family that come with a page are in no order. */
export function recentOf(rows: readonly RecentRow[]): readonly RecentThread[] {
  return rows
    .filter(({ running, btw, threadKind }) => !running && btw === undefined && (threadKind ?? "branch") === "branch")
    .toSorted((a, b) => b.lastPromptAt - a.lastPromptAt)
    .slice(0, MOST_THREADS)
    .map(({ id, name, firstUserMessage, provider, lastProvider, lastPromptAt }) => ({
      id,
      title: name ?? firstUserMessage ?? "New thread",
      agentId: lastProvider ?? provider,
      at: lastPromptAt,
    }));
}

/** Kept between two times it is open, so that it opens as large as it is going to be. */
let last: Rest = { threads: [], repos: [] };
let lookedAt = 0;

async function readRepos(): Promise<readonly UncommittedRepo[]> {
  if (Date.now() - lookedAt < FRESH_MS) return last.repos;
  const repos = (await loopNotch()?.uncommitted()) ?? [];
  lookedAt = Date.now();
  return repos;
}

/** `again`: something was committed just now. */
export function useRest(): { readonly rest: Rest; readonly again: () => void } {
  const [rest, setRest] = useState(last);
  const keep = useCallback((more: Partial<Rest>) => {
    last = { ...last, ...more };
    setRest(last);
  }, []);
  const read = useCallback(() => {
    // Each as soon as it is there, and neither is worth an error: the field above them works without.
    const log = (cause: unknown) => console.error("[notch]", cause);
    call<readonly RecentRow[]>("session.list", { limit: THREADS_READ, order: "prompt" }).then((rows) => keep({ threads: recentOf(rows) }), log);
    readRepos().then((repos) => keep({ repos }), log);
  }, [keep]);
  useEffect(read, [read]);
  const again = useCallback(() => {
    lookedAt = 0;
    read();
  }, [read]);
  return { rest, again };
}
