/**
 * What a thread's agent is doing right now, for its row.
 *
 * It reads the live turn itself rather than the thread list, which is rebuilt
 * whole and so must not hear of every tool call.
 */
import { useEffect, useState } from "react";

import { onLiveTurnChange, readLiveTurn } from "../../../loop/handlers/liveTurn";
import { activityText } from "./activityText";

/** An agent can read ten files in a second; faster than this, the line only flickers. */
const MIN_BETWEEN_MS = 1_000;

export interface ThreadActivity {
  readonly text: string;
  /** When the turn started, ISO; null until this window hears of it. */
  readonly startedAt: string | null;
}

function read(sessionId: string): ThreadActivity {
  const turn = readLiveTurn(sessionId);
  return { text: activityText(turn), startedAt: turn?.startedAt ?? null };
}

/** Follows the turn while `working`, and keeps the last thing it did after. */
export function useThreadActivity(sessionId: string, working: boolean): ThreadActivity {
  const [activity, setActivity] = useState(() => read(sessionId));
  useEffect(() => {
    if (!working) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const show = () => {
      timer = null;
      const next = read(sessionId);
      setActivity((shown) => (shown.text === next.text && shown.startedAt === next.startedAt ? shown : next));
    };
    show();
    const unsubscribe = onLiveTurnChange((changed) => {
      if (changed === sessionId) timer ??= setTimeout(show, MIN_BETWEEN_MS);
    });
    return () => {
      unsubscribe();
      if (timer !== null) clearTimeout(timer);
    };
  }, [sessionId, working]);
  return activity;
}
