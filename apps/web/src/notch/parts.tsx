/** The small things every card of the notch is made of. */
import { CornerDownLeftIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";

import { providerInitials } from "../loop/providers";
import { useAgentPresentation } from "../loop/providers/useAgentPresentation";
import { cn } from "../lib/utils";
import type { NotchThread } from "./bridge";

/** An account is its agent under another name (`claude-code--work`), with the same mark. */
const kindOf = (agentId: string): string => agentId.split("--", 1)[0] ?? agentId;

export function useAgentName(agentId: string): string {
  return useAgentPresentation(kindOf(agentId)).label;
}

export function AgentMark({ agentId, className }: { readonly agentId: string; readonly className?: string }) {
  const { icon: Mark, label } = useAgentPresentation(kindOf(agentId));
  return (
    <span className={cn("mark", className)} role="img" aria-label={label}>
      {Mark ? <Mark /> : providerInitials(label)}
    </span>
  );
}

/** Whose card it is, and what it is about. */
export function CardHead({ thread, children }: { readonly thread: NotchThread; readonly children: ReactNode }) {
  return (
    <header className="head">
      <AgentMark agentId={thread.agentId} className="large" />
      <div>
        <b>{children}</b>
        <span>{[thread.title, thread.project, thread.machine].filter(Boolean).join(" · ")}</span>
      </div>
    </header>
  );
}

export function Button({ tone = "plain", ...rest }: ComponentProps<"button"> & { readonly tone?: "plain" | "main" | "quiet" }) {
  return <button type="button" {...rest} className={`button ${tone}`} />;
}

/** A second click of a double click on the last card must not land on this one's button. */
const SETTLE_MS = 400;

/** False for a moment after the card has come up. */
export function useSettled(): boolean {
  const [isSettled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  return isSettled;
}

/** Something the person asked for: whether it is on its way, and why it failed. */
export function useAct(): { readonly isBusy: boolean; readonly error: string | null; readonly act: (what: () => Promise<unknown>) => Promise<boolean> } {
  const [isBusy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = async (what: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await what();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { isBusy, error, act };
}

export function Trouble({ children }: { readonly children: string | null }) {
  return children ? <p className="trouble" role="alert">{children}</p> : null;
}

/** Grows with what is typed. Enter sends, and with Shift starts a line. */
export function MessageField({
  label,
  isBusy,
  startsFocused = false,
  onSend,
}: {
  readonly label: string;
  readonly isBusy: boolean;
  readonly startsFocused?: boolean;
  readonly onSend: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const own = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (startsFocused) own.current?.querySelector("textarea")?.focus();
  }, [startsFocused]);
  const canSend = text.trim() !== "" && !isBusy;
  const send = () => {
    if (canSend) onSend(text);
  };
  return (
    <form
      ref={own}
      className="field"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <textarea
        rows={1}
        aria-label={label}
        placeholder={label}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          send();
        }}
      />
      <button type="submit" aria-label="Send" disabled={!canSend}>
        <CornerDownLeftIcon />
      </button>
    </form>
  );
}
