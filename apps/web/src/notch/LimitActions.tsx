/** An agent reached its usage limit: another one can carry the job on, in the same thread. */
import { useEffect, useState } from "react";

import type { FinishedThread } from "./bridge";
import { carryOn, othersThan, type Places, readPlaces, resumeAtReset } from "./jobs";
import { AgentMark, Button, Trouble, useAct, useAgentName } from "./parts";

const MOST_OFFERED = 2;

const timeOf = (at: number): string => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export function LimitActions({ thread }: { readonly thread: FinishedThread }) {
  const agent = useAgentName(thread.agentId);
  const [places, setPlaces] = useState<Places | null>(null);
  const [waits, setWaits] = useState(false);
  const { isBusy, error, act } = useAct();
  useEffect(() => {
    // Another computer's agents are its own.
    if (!thread.machine) void readPlaces().then(setPlaces, () => undefined);
  }, [thread.machine]);
  const resetAt = thread.limit?.resetAt ?? null;
  return (
    <>
      <p className="words">{waits && resetAt !== null ? `It goes on by itself at ${timeOf(resetAt)}.` : resetAt !== null ? `It can go on at ${timeOf(resetAt)}, or another agent takes over now.` : "Another agent can take over now."}</p>
      <div className="offers">
        {(places ? othersThan(places, thread.agentId).slice(0, MOST_OFFERED) : []).map((other) => (
          <Button key={other.id} tone="main" disabled={isBusy} onClick={() => void act(() => carryOn(places!, thread, agent, other))}>
            <AgentMark agentId={other.id} /> Carry on with {other.name}
          </Button>
        ))}
        {resetAt !== null && !waits ? <Button disabled={isBusy} onClick={() => void act(() => resumeAtReset(thread.id)).then(setWaits)}>Wait until {timeOf(resetAt)}</Button> : null}
      </div>
      <Trouble>{error}</Trouble>
    </>
  );
}
