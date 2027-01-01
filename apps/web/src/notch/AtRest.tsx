/** The notch while nothing runs: a field for a new job, the last threads to go on with, and what nobody has committed yet. */
import { CheckIcon, CornerDownLeftIcon, FolderIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { baseName } from "../lib/filePaths";
import { loopNotch, type UncommittedRepo } from "./bridge";
import { CommitField, filesOf } from "./CommitField";
import { reply } from "./jobs";
import { AgentMark, Button, MessageField, Trouble, useAct, useAgentName } from "./parts";
import { type RecentThread, useRest } from "./rest";
import { lasted } from "./time";

function Part({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  return (
    <section className="part">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

interface ItemProps {
  readonly isOpen: boolean;
  readonly onOpen: () => void;
  readonly onClose: () => void;
}

function Recent({ thread, isOpen, onOpen, onClose, onShow }: ItemProps & { readonly thread: RecentThread; readonly onShow: () => void }) {
  const agent = useAgentName(thread.agentId);
  const { isBusy, error, act } = useAct();
  const send = async (words: string) => {
    if (await act(() => reply(thread.id, words))) onClose();
  };
  return (
    <>
      <div className="item">
        <button type="button" className="row" onClick={onShow}>
          <AgentMark agentId={thread.agentId} />
          <span><b>{thread.title}</b></span>
          <time>{lasted(Date.now() - thread.at)}</time>
        </button>
        {isOpen ? <Button tone="quiet" onClick={onClose}>Cancel</Button> : <Button onClick={onOpen}>Continue</Button>}
      </div>
      {isOpen ? <MessageField label={`Reply to ${agent}`} isBusy={isBusy} startsFocused onSend={(words) => void send(words)} /> : null}
      <Trouble>{error}</Trouble>
    </>
  );
}

function FilePicks({ files, left, onLeft }: { readonly files: readonly string[]; readonly left: ReadonlySet<string>; readonly onLeft: (left: ReadonlySet<string>) => void }) {
  const toggle = (path: string) => {
    const next = new Set(left);
    if (!next.delete(path)) next.add(path);
    onLeft(next);
  };
  const hasAll = left.size === 0;
  return (
    <div className="picks" role="group" aria-label="Files to commit">
      {files.length > 1 ? <button type="button" className="all" onClick={() => onLeft(new Set(hasAll ? files : []))}>{hasAll ? "Pick none" : "Pick all"}</button> : null}
      {files.map((path) => (
        <button key={path} type="button" role="checkbox" aria-checked={!left.has(path)} onClick={() => toggle(path)}>
          <i><CheckIcon /></i>
          <bdi>{path}</bdi>
        </button>
      ))}
    </div>
  );
}

function Uncommitted({ repo: { folder, files }, isOpen, onOpen, onClose, onCommitted }: ItemProps & { readonly repo: UncommittedRepo; readonly onCommitted: () => void }) {
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const picked = files.filter((path) => !left.has(path));
  return (
    <>
      <div className="item">
        <span className="row">
          <FolderIcon />
          <span><b>{baseName(folder)}</b></span>
          <time>{filesOf(files.length)}</time>
        </span>
        {isOpen ? null : <Button onClick={onOpen}>Commit</Button>}
      </div>
      {isOpen ? (
        <CommitField
          count={picked.length}
          onCommit={(message) => loopNotch()!.commitIn(folder, picked, message)}
          onCancel={onClose}
          onDone={() => {
            onClose();
            onCommitted();
          }}
        >
          <FilePicks files={files} left={left} onLeft={setLeft} />
        </CommitField>
      ) : null}
    </>
  );
}

export interface AtRestProps {
  readonly onNew: () => void;
  readonly onOpen: (sessionId: string) => void;
  /** Somebody writes in it, which must not go from under them. */
  readonly onWriting: (on: boolean) => void;
}

export function AtRest({ onNew, onOpen, onWriting }: AtRestProps) {
  const { rest: { threads, repos }, again } = useRest();
  /** The thread or the folder that is written to. */
  const [open, setOpen] = useState<string | null>(null);
  const change = (what: string | null) => {
    setOpen(what);
    onWriting(what !== null);
  };
  const itemOf = (what: string): ItemProps => ({ isOpen: open === what, onOpen: () => change(what), onClose: () => change(null) });
  return (
    <>
      <button type="button" className="field start" onClick={onNew}>
        <span>What should be done?</span>
        <CornerDownLeftIcon />
      </button>
      {threads.length ? (
        <Part title="Pick up again">
          {threads.map((thread) => <Recent key={thread.id} thread={thread} {...itemOf(thread.id)} onShow={() => onOpen(thread.id)} />)}
        </Part>
      ) : null}
      {repos.length ? (
        <Part title="Not committed yet">
          {repos.map((repo) => <Uncommitted key={repo.folder} repo={repo} {...itemOf(repo.folder)} onCommitted={again} />)}
        </Part>
      ) : null}
    </>
  );
}
