/** Every thread the notch knows of, and the way to a new job. */
import { BellOffIcon, BellIcon, PlusIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import { plainLine } from "../lib/plainLine";
import { AtRest } from "./AtRest";
import { loopNotch, type NotchState, type NotchThread } from "./bridge";
import { AgentMark, Button } from "./parts";
import { lasted } from "./time";

const MINUTE_MS = 60_000;
const QUIET_MS = 60 * MINUTE_MS;
const WORDS_SHOWN = 90;

/** The time, again every minute, for as long as the list is open. */
function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), MINUTE_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Row({ thread, tone, says, time, onClick }: { readonly thread: NotchThread; readonly tone: string; readonly says: ReactNode; readonly time?: string; readonly onClick: () => void }) {
  return (
    <button type="button" className="row" onClick={onClick}>
      <AgentMark agentId={thread.agentId} />
      <span>
        <b>{thread.title}</b>
        <small className={tone}>{says}</small>
      </span>
      <time>{thread.machine ?? time}</time>
    </button>
  );
}

function Quiet({ until }: { readonly until: number | null }) {
  const set = (next: number | null) => loopNotch()?.quiet(next);
  if (until === null) return <Button tone="quiet" onClick={() => set(Date.now() + QUIET_MS)}><BellOffIcon /> Quiet for an hour</Button>;
  const time = new Date(until).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return <Button tone="quiet" onClick={() => set(null)}><BellIcon /> Quiet until {time}</Button>;
}

export interface ThreadListProps {
  readonly state: NotchState;
  readonly onPick: (sessionId: string) => void;
  readonly onOpen: (sessionId: string) => void;
  readonly onNew: () => void;
  readonly onOpenOren: () => void;
  /** Somebody writes a reply or a commit message in it. */
  readonly onWriting?: (on: boolean) => void;
}

export function ThreadList({ state: { asking, working, finished, quietUntil }, onPick, onOpen, onNew, onOpenOren, onWriting }: ThreadListProps) {
  const now = useNow();
  const [isWriting, setWriting] = useState(false);
  const isEmpty = asking.length + working.length + finished.length === 0;
  // Something that starts now must not take the field away from under somebody's words.
  const isAtRest = isEmpty || isWriting;
  const write = (on: boolean) => {
    setWriting(on);
    onWriting?.(on);
  };
  const askers = new Set(asking.map(({ id }) => id));
  return (
    <section className="card">
      <div className="rows" hidden={isEmpty}>
        {asking.map((thread) => <Row key={thread.prompt.id} thread={thread} tone="asks" says="Asks you something" onClick={() => onPick(thread.id)} />)}
        {working.filter(({ id }) => !askers.has(id)).map((thread) => <Row key={thread.id} thread={thread} tone="works" says={thread.doing} time={lasted(now - thread.startedAt)} onClick={() => onOpen(thread.id)} />)}
        {finished.map((thread) => (
          <Row key={thread.id} thread={thread} tone={thread.failed ? "failed" : "done"} says={plainLine(thread.reply, WORDS_SHOWN) || (thread.failed ? "Stopped" : "Done")} time={lasted(now - thread.endedAt)} onClick={() => onPick(thread.id)} />
        ))}
      </div>
      {isAtRest ? <AtRest onNew={onNew} onOpen={onOpen} onWriting={write} /> : null}
      <footer>
        {isAtRest ? null : <Button onClick={onNew}><PlusIcon /> New job</Button>}
        <Quiet until={quietUntil} />
        <i />
        {finished.length ? <Button tone="quiet" onClick={() => loopNotch()?.forget(finished.map(({ id }) => id))}>Clear</Button> : null}
        <Button tone="quiet" onClick={onOpenOren}>Open oren</Button>
      </footer>
    </section>
  );
}
