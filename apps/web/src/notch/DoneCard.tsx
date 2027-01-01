/** How a thread ended: what the agent said, what it changed, and a field to go on. */
import { useEffect, useState } from "react";

import { useEffectEvent } from "../hooks/useEffectEvent";
import { plainLine } from "../lib/plainLine";
import { type ChangedFile, type FinishedThread, loopNotch } from "./bridge";
import { reply } from "./jobs";
import { LimitActions } from "./LimitActions";
import { Button, CardHead, MessageField, Trouble, useAct, useAgentName } from "./parts";

/** Long enough to read the last words; the pointer or the keyboard on it keeps it. */
const STAYS_MS = 10_000;
/** As much as six lines hold. */
const WORDS_SHOWN = 380;
const FILES_SHOWN = 4;

const sum = (files: readonly ChangedFile[], what: "additions" | "deletions") => files.reduce((total, file) => total + file[what], 0);
const filesOf = (count: number): string => `${count} ${count === 1 ? "file" : "files"}`;

function Lines({ additions, deletions }: Pick<ChangedFile, "additions" | "deletions">) {
  return <em><ins>+{additions}</ins> <del>−{deletions}</del></em>;
}

function Changes({ files }: { readonly files: readonly ChangedFile[] }) {
  return (
    <ul className="changes">
      {files.slice(0, FILES_SHOWN).map((file) => (
        <li key={file.path}><bdi>{file.path}</bdi><Lines {...file} /></li>
      ))}
      {files.length > FILES_SHOWN ? <li><span>and {filesOf(files.length - FILES_SHOWN)} more</span><Lines additions={sum(files.slice(FILES_SHOWN), "additions")} deletions={sum(files.slice(FILES_SHOWN), "deletions")} /></li> : null}
    </ul>
  );
}

/** The message first: nothing is committed under one nobody has read. */
function CommitField({ thread, onDone, onCancel }: { readonly thread: FinishedThread; readonly onDone: () => void; readonly onCancel: () => void }) {
  const [message, setMessage] = useState(thread.title);
  const { isBusy, error, act } = useAct();
  const commit = async () => {
    if (await act(() => loopNotch()!.commit(thread.id, message.trim()))) onDone();
  };
  return (
    <form
      className="commit"
      onSubmit={(event) => {
        event.preventDefault();
        void commit();
      }}
    >
      <input aria-label="Commit message" value={message} disabled={isBusy} onChange={(event) => setMessage(event.target.value)} />
      <Trouble>{error}</Trouble>
      <footer>
        <i />
        <Button tone="quiet" disabled={isBusy} onClick={onCancel}>Cancel</Button>
        <Button tone="main" type="submit" disabled={isBusy || message.trim() === ""}>{isBusy ? "Committing…" : `Commit ${filesOf(thread.files.length)}`}</Button>
      </footer>
    </form>
  );
}

export interface DoneCardProps {
  readonly thread: FinishedThread;
  /** Away with the card; the thread stays in the list. */
  readonly onPass: () => void;
  readonly onOpen: (onChanges: boolean) => void;
  /** Whether it goes by itself: not one that was picked, or one somebody is at. */
  readonly goesAway: boolean;
}

type CommitStep = "none" | "asking" | "done";

export function DoneCard({ thread, goesAway, onPass, onOpen }: DoneCardProps) {
  const agent = useAgentName(thread.agentId);
  const [commit, setCommit] = useState<CommitStep>("none");
  const { isBusy, error, act } = useAct();
  const isLeaving = goesAway && commit === "none" && !thread.limit;
  // An event, so that the time doesn't start again with everything the other agents do.
  const pass = useEffectEvent(onPass);
  useEffect(() => {
    if (!isLeaving) return;
    const timer = setTimeout(() => pass(), STAYS_MS);
    return () => clearTimeout(timer);
  }, [isLeaving, pass]);
  const { files, limit, failed } = thread;
  const words = plainLine(thread.reply, WORDS_SHOWN);
  return (
    <section className="card">
      <CardHead thread={thread}>{limit ? `${agent} reached its usage limit` : failed ? `${agent} stopped with an error` : `${agent} is done`}</CardHead>
      {words ? <p className="words">{words}</p> : null}
      {files.length ? <Changes files={files} /> : null}
      {limit ? <LimitActions thread={thread} /> : null}
      {commit === "asking" ? <CommitField thread={thread} onDone={() => setCommit("done")} onCancel={() => setCommit("none")} /> : null}
      {commit !== "asking" && !limit ? <MessageField label={`Reply to ${agent}`} isBusy={isBusy} onSend={(text) => void act(() => reply(thread.id, text))} /> : null}
      <Trouble>{error}</Trouble>
      {commit === "asking" ? null : (
        <footer>
          <Button tone="quiet" onClick={onPass}>Close</Button>
          <i />
          <Button onClick={() => onOpen(false)}>Open</Button>
          {files.length ? <Button onClick={() => onOpen(true)}>Open diff</Button> : null}
          {files.length && !thread.machine ? <Button disabled={commit === "done"} onClick={() => setCommit("asking")}>{commit === "done" ? "Committed" : "Commit"}</Button> : null}
        </footer>
      )}
    </section>
  );
}
