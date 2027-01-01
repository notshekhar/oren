/** A message from any app: a new job for an agent, or one for a thread that is there already, with files and what was copied. */
import { ClipboardIcon, FileIcon, FolderIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import { baseName } from "../lib/filePaths";
import { loopNotch, type NotchThread } from "./bridge";
import { messageOf, type Places, readPlaces, reply, startJob } from "./jobs";
import { AgentMark, Button, CardHead, MessageField, Trouble, useAct } from "./parts";

const MOST_AGENTS = 5;
/** More than one line has room for, which ends in dots. */
const COPIED_SHOWN = 120;

function Choice({ isPicked, onPick, children }: { readonly isPicked: boolean; readonly onPick: () => void; readonly children: ReactNode }) {
  return <button type="button" role="radio" aria-checked={isPicked} className="choice" onClick={onPick}>{children}</button>;
}

function usePlaces(): { readonly places: Places | null; readonly trouble: string | null } {
  const [places, setPlaces] = useState<Places | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  useEffect(() => {
    void readPlaces().then(setPlaces, (cause: unknown) => setTrouble(cause instanceof Error ? cause.message : String(cause)));
  }, []);
  return { places, trouble };
}

function useCopied(): string {
  const [copied, setCopied] = useState("");
  useEffect(() => {
    void loopNotch()?.copied().then(setCopied);
  }, []);
  return copied;
}

export interface NewJobProps {
  /** The thread it goes to; null for a new one. */
  readonly thread: NotchThread | null;
  readonly files: readonly string[];
  readonly withCopied: boolean;
  readonly onCopied: (on: boolean) => void;
  /** Sent, or not wanted any more. */
  readonly onClose: () => void;
}

export function NewJob({ thread, files, withCopied, onCopied, onClose }: NewJobProps) {
  const { places, trouble } = usePlaces();
  const copied = useCopied();
  const [cwd, setCwd] = useState<string | null>(null);
  const [agentId, setAgentId] = useState<string | null>(null);
  const { isBusy, error, act } = useAct();
  const project = places?.projects.find((one) => one.cwd === cwd) ?? places?.projects[0];
  const agent = places?.agents.find(({ id }) => id === agentId) ?? places?.agents[0];
  const isReady = thread !== null || (places !== null && project !== undefined && agent !== undefined);
  const send = async (words: string) => {
    const message = messageOf(words, files, withCopied ? copied : null);
    const sent = await act(() => (thread ? reply(thread.id, message) : startJob(places!, project!, agent!.id, message)));
    if (sent) onClose();
  };
  return (
    <section className="card">
      {thread ? <CardHead thread={thread}>Send to this thread</CardHead> : null}
      <MessageField label={thread ? "What should it do with this?" : "What should be done?"} isBusy={isBusy || !isReady} startsFocused onSend={(words) => void send(words)} />
      <div className="with">
        {files.map((path) => <span key={path} className="chip"><FileIcon />{baseName(path)}</span>)}
        {copied ? <button type="button" role="checkbox" aria-checked={withCopied} className="choice" onClick={() => onCopied(!withCopied)}><ClipboardIcon /><span>{withCopied ? "With" : "Add"} what you copied: {copied.replace(/\s+/g, " ").slice(0, COPIED_SHOWN)}</span></button> : null}
      </div>
      {thread || !places ? null : (
        <>
          <div className="choices" role="radiogroup" aria-label="Agent">
            {places.agents.slice(0, MOST_AGENTS).map(({ id, name }) => <Choice key={id} isPicked={id === agent?.id} onPick={() => setAgentId(id)}><AgentMark agentId={id} />{name}</Choice>)}
          </div>
          <div className="choices" role="radiogroup" aria-label="Project">
            {places.projects.map((one) => <Choice key={one.cwd} isPicked={one === project} onPick={() => setCwd(one.cwd)}><FolderIcon />{one.name}</Choice>)}
          </div>
          {project ? null : <p className="empty">Open a project in oren first.</p>}
        </>
      )}
      <Trouble>{error ?? trouble}</Trouble>
      <footer>
        <i />
        <Button tone="quiet" onClick={onClose}>Close</Button>
      </footer>
    </section>
  );
}
