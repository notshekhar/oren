/** Last step of "Add agent": signing in to it, without leaving the window. */
import { useState } from "react";

import { agentActions, agentPromptSession, type AgentRow } from "../../../loop/agents";
import { cn } from "~/lib/utils";
import { PromptCards } from "../../chat/PromptCard";
import { Button } from "../../ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogTitle } from "../../ui/dialog";
import { Spinner } from "../../ui/spinner";
import { AgentMark } from "./AgentMark";
import { headline, STATE_DOT } from "./agentStatus";
import { startSignIn } from "./startSignIn";

export function AgentSignInStep({ agent, checking, onFinish }: { agent: AgentRow; checking: boolean; onFinish: () => void }) {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Not every agent says whether it is signed in; then a sign-in that went through is the word on it.
  const [signedIn, setSignedIn] = useState(false);
  const isReady = agent.state === "ready" || agent.state === "not-required" || (signedIn && agent.state === "unknown");
  const isBusy = pending !== null || agent.busy !== undefined;
  const canSignIn = agent.authMethods.length > 0 && !isReady;
  const isDone = !isBusy && !canSignIn && agent.state !== "error";

  const run = async (label: string, action: () => Promise<unknown>) => {
    setPending(label);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPending(null);
    }
  };
  const signIn = async (methodId: string) => {
    const outcome = await startSignIn(agent, methodId);
    // That terminal is a window of its own, and checks the agent when it closes.
    if (outcome === "in oren") onFinish();
    else if (outcome === "finished") setSignedIn(true);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{isDone ? `${agent.name} is ready` : `Set up ${agent.name}`}</DialogTitle>
        <DialogDescription>{isDone ? "Pick it from the model picker in any thread." : "It is added. You can also do this later in Settings."}</DialogDescription>
      </DialogHeader>
      <DialogPanel className="space-y-4">
        <div className="flex items-center gap-3">
          <AgentMark icon={agent.icon} id={agent.id} name={agent.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{agent.name}</p>
            <p aria-live="polite" className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
              {isBusy ? <Spinner className="size-3" /> : <span className={cn("size-1.5 shrink-0 rounded-full", STATE_DOT[agent.state])} />}
              <span className="truncate">{pending ?? (isDone && signedIn ? "Signed in" : headline(agent, checking))}</span>
            </p>
          </div>
          {isDone ? null : (
            <Button disabled={isBusy} onClick={() => void run("Checking…", () => agentActions.refresh(agent.id))} size="sm" variant="ghost">
              Check again
            </Button>
          )}
        </div>
        {canSignIn ? (
          <div className="divide-y divide-border/50 rounded-xl border border-border/60">
            {agent.authMethods.map((method) => (
              <div className="flex items-center gap-3 px-3 py-2.5" key={method.id}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-foreground">{method.name}</p>
                  {method.description ? <p className="text-xs text-muted-foreground">{method.description}</p> : null}
                </div>
                <Button disabled={isBusy} onClick={() => void run("Signing in…", () => signIn(method.id))} size="sm" variant="outline">
                  Sign in
                </Button>
              </div>
            ))}
          </div>
        ) : null}
        <PromptCards className="flex flex-col gap-2" sessionId={agentPromptSession(agent.id)} />
        {(error ?? agent.error) ? (
          <p className="text-[13px] break-words text-destructive" role="alert">
            {error ?? agent.error}
          </p>
        ) : null}
      </DialogPanel>
      <DialogFooter>
        <Button onClick={onFinish} variant={isDone ? "default" : "outline"}>
          {isDone ? "Done" : "Skip for now"}
        </Button>
      </DialogFooter>
    </>
  );
}
