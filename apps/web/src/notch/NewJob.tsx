/** A message from any app: a new job for an agent, or one for a thread that is there already, with files and what was copied. */
import { ClipboardIcon, FileIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { baseName } from "../lib/filePaths";
import { loopNotch, type NotchThread } from "./bridge";
import { JobPickers } from "./JobPickers";
import { choicesFor, messageOf, type Places, type Project, readModels, readPlaces, reply, startJob } from "./jobs";
import type { Choices, Model } from "./modelChoice";
import { Button, CardHead, MessageField, Trouble, useAct } from "./parts";

/** More than one line has room for, which ends in dots. */
const COPIED_SHOWN = 120;

interface Read {
  readonly places: Places | null;
  readonly models: readonly Model[] | null;
  readonly trouble: string | null;
}

/** `isWanted`: a message for a thread that is there already goes where that one is. */
function useRead(isWanted: boolean): Read {
  const [places, setPlaces] = useState<Places | null>(null);
  const [models, setModels] = useState<readonly Model[] | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  useEffect(() => {
    if (!isWanted) return;
    const fail = (cause: unknown) => setTrouble(cause instanceof Error ? cause.message : String(cause));
    void readPlaces().then(setPlaces, fail);
    void readModels().then(setModels, fail);
  }, [isWanted]);
  return { places, models, trouble };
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
  const { places, models, trouble } = useRead(thread === null);
  const copied = useCopied();
  const own = useRef<HTMLElement>(null);
  const [pickedProject, setProject] = useState<Project | null>(null);
  const [pickedChoices, setChoices] = useState<Choices | null>(null);
  const { isBusy, error, act } = useAct();
  const project = pickedProject ?? places?.projects[0];
  const firstAgent = places?.agents[0];
  const choices = pickedChoices ?? (places && firstAgent ? choicesFor(places, firstAgent.id) : null);
  const isReady = thread !== null || (project !== undefined && choices !== null);
  const send = async (words: string) => {
    const message = messageOf(words, files, withCopied ? copied : null);
    const sent = await act(() => (thread ? reply(thread.id, message) : startJob(project!, choices!, message)));
    if (sent) onClose();
  };
  const close = <Button tone="quiet" onClick={onClose}>Close</Button>;
  return (
    <section className="card" ref={own}>
      {thread ? <CardHead thread={thread}>Send to this thread</CardHead> : null}
      <MessageField label={thread ? "What should it do with this?" : "What should be done?"} isBusy={isBusy || !isReady} startsFocused onSend={(words) => void send(words)} />
      <div className="with">
        {files.map((path) => <span key={path} className="chip"><FileIcon />{baseName(path)}</span>)}
        {copied ? <button type="button" role="checkbox" aria-checked={withCopied} className="choice" onClick={() => onCopied(!withCopied)}><ClipboardIcon /><span>{withCopied ? "With" : "Add"} what you copied: {copied.replace(/\s+/g, " ").slice(0, COPIED_SHOWN)}</span></button> : null}
      </div>
      <Trouble>{error ?? trouble}</Trouble>
      {places && !project ? <p className="empty">Open a project in oren first.</p> : null}
      {thread || !places ? (
        <footer>
          <i />
          {close}
        </footer>
      ) : (
        <JobPickers places={places} models={models} choices={choices} project={project} onChoices={setChoices} onProject={setProject} onClosed={() => own.current?.querySelector("textarea")?.focus()}>
          {close}
        </JobPickers>
      )}
    </section>
  );
}
