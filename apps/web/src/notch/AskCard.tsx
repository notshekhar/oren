/** What an agent waits for: a command to allow, a question, a page to open. */
import { useState } from "react";

import { FormBody } from "../components/chat/PromptCard";
import { PermissionDetail } from "../components/chat/prompt/PermissionDetail";
import type { PermissionOption, PermissionPrompt, PromptAnswer, UrlPrompt } from "../loop/prompts";
import type { AskingThread } from "./bridge";
import { answer } from "./jobs";
import { Button, CardHead, Trouble, useAct, useAgentName, useSettled } from "./parts";

const WANTS: Readonly<Record<string, string>> = {
  execute: "wants to run a command",
  edit: "wants to change a file",
  delete: "wants to delete a file",
  move: "wants to move a file",
  fetch: "wants to open a page",
  switch_mode: "has a plan",
};

function titleOf({ prompt }: AskingThread, agent: string): string {
  if (prompt.kind === "form") return `${agent} has a question`;
  if (prompt.kind === "url") return `${agent} needs you to open a page`;
  return `${agent} ${WANTS[prompt.toolKind ?? ""] ?? "asks for permission"}`;
}

/** The plain yes comes last, where the eye lands, and what lasts is quieter than what counts once. */
const ORDER: readonly PermissionOption["kind"][] = ["reject_always", "reject_once", "allow_always", "allow_once"];

function PermissionButtons({ prompt, isOff, onAnswer }: { readonly prompt: PermissionPrompt; readonly isOff: boolean; readonly onAnswer: (value: PromptAnswer) => void }) {
  const options = prompt.options.toSorted((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  const main = options.find(({ kind }) => kind === "allow_once");
  return options.map((option) => (
    <Button key={option.optionId} tone={option === main ? "main" : "plain"} disabled={isOff} onClick={() => onAnswer({ optionId: option.optionId })}>
      {option.name}
    </Button>
  ));
}

function UrlButtons({ prompt, isOff, onAnswer }: { readonly prompt: UrlPrompt; readonly isOff: boolean; readonly onAnswer: (value: PromptAnswer) => void }) {
  const [isOpened, setOpened] = useState(false);
  const open = () => {
    window.open(prompt.url, "_blank", "noopener");
    setOpened(true);
  };
  return (
    <>
      <Button disabled={isOff} onClick={() => onAnswer({ action: "cancel" })}>Cancel</Button>
      <Button disabled={isOff} tone={isOpened ? "plain" : "main"} onClick={open}>Open the page</Button>
      {isOpened ? <Button disabled={isOff} tone="main" onClick={() => onAnswer({ action: "accept" })}>Done</Button> : null}
    </>
  );
}

export interface AskCardProps {
  readonly thread: AskingThread;
  /** How many questions wait, this one too. */
  readonly waiting: number;
  readonly onLater: () => void;
  readonly onOpen: () => void;
}

export function AskCard({ thread, waiting, onLater, onOpen }: AskCardProps) {
  const { prompt } = thread;
  const agent = useAgentName(thread.agentId);
  const isSettled = useSettled();
  const { isBusy, error, act } = useAct();
  const isOff = isBusy || !isSettled;
  const send = (value: PromptAnswer) => {
    if (isSettled) void act(() => answer(prompt, value));
  };
  return (
    <section className="card">
      <CardHead thread={thread}>{titleOf(thread, agent)}</CardHead>
      <div className="asked">
        {prompt.kind === "permission" ? <PermissionDetail prompt={prompt} /> : null}
        {prompt.kind === "form" ? <FormBody prompt={prompt} busy={isOff} onAnswer={send} /> : null}
        {prompt.kind === "url" ? <><p>{prompt.message}</p><code>{prompt.url}</code></> : null}
      </div>
      <Trouble>{error}</Trouble>
      <footer>
        <Button tone="quiet" onClick={onLater}>Later</Button>
        <Button tone="quiet" onClick={onOpen}>Open</Button>
        {waiting > 1 ? <span className="count">{waiting} waiting</span> : null}
        <div className="answers">
          {prompt.kind === "permission" ? <PermissionButtons prompt={prompt} isOff={isOff} onAnswer={send} /> : null}
          {prompt.kind === "url" ? <UrlButtons prompt={prompt} isOff={isOff} onAnswer={send} /> : null}
        </div>
      </footer>
    </section>
  );
}
