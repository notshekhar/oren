/**
 * The commands a thread's agent left running: each with its newest line of
 * output, and all of it under the row once opened.
 *
 * Stop does not go through the agent: Claude's adapter offers a stop only to
 * clients that claim JetBrains AIR, which strips raw tool input and output.
 * oren core finds the shell's process under the adapter instead and ends its
 * group (core/shellStop.ts); when it cannot, the row says to ask in chat.
 */
import { useLayoutEffect, useRef, useState } from "react";

import { useNowSecond } from "../../hooks/useNowSecond";
import { lastTerminalLine, plainTerminalText } from "../../lib/terminalText";
import { cn } from "../../lib/utils";
import { type BackgroundShell, clearFinishedShells, stopBackgroundShell, useShellOutput } from "../../loop/backgroundShells";
import { formatDuration } from "../../session-logic";
import { Button } from "../ui/button";
import { POPUP_LABEL_CLASS } from "../ui/popupLabel";

/** This close to the end still counts as reading the newest output. */
const NEAR_END_PX = 24;

const failed = (shell: BackgroundShell) => !shell.running && shell.exitCode !== null && shell.exitCode !== 0;

/** Running ones first; within each, the newest first. */
export function shellsInOrder(shells: readonly BackgroundShell[]): BackgroundShell[] {
  const newestFirst = [...shells].reverse();
  return [...newestFirst.filter((shell) => shell.running), ...newestFirst.filter((shell) => !shell.running)];
}

function StateDot({ shell }: { readonly shell: BackgroundShell }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-1.5 shrink-0 rounded-full",
        shell.running && "bg-blue-600 dark:bg-blue-400",
        failed(shell) && "bg-destructive",
        !shell.running && !failed(shell) && "border border-muted-foreground/70",
      )}
    />
  );
}

function ShellStatus({ shell }: { readonly shell: BackgroundShell }) {
  const now = useNowSecond(shell.running);
  if (shell.running) return formatDuration(Math.max(1000, now - shell.startedAt));
  return failed(shell) ? `failed (${shell.exitCode})` : "done";
}

/** Nothing to say on success: the row turns finished. */
function StopButton({ sessionId, shell }: { readonly sessionId: string; readonly shell: BackgroundShell }) {
  const [state, setState] = useState<"idle" | "stopping" | "not-found">("idle");
  if (state === "not-found") {
    return <span className="shrink-0 pr-2 text-muted-foreground text-xs">Can't stop it here. Ask the agent.</span>;
  }
  return (
    <Button
      aria-label={`Stop ${shell.command}`}
      className="shrink-0 text-muted-foreground hover:text-foreground"
      disabled={state === "stopping"}
      onClick={() => {
        setState("stopping");
        void stopBackgroundShell(sessionId, shell.id).then((outcome) =>
          setState(outcome === "stopped" ? "idle" : "not-found"),
        );
      }}
      size="xs"
      type="button"
      variant="ghost"
    >
      {state === "stopping" ? "Stopping" : "Stop"}
    </Button>
  );
}

/** Opens at its end and stays there as lines come in, unless scrolled up. */
function ShellOutput({ shell, output }: { readonly shell: BackgroundShell; readonly output: string }) {
  const ref = useRef<HTMLPreElement>(null);
  const followsRef = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && followsRef.current) el.scrollTop = el.scrollHeight;
  }, [output]);
  return (
    <pre
      className="mr-2 max-h-64 overflow-auto whitespace-pre-wrap pt-1 pb-2 pl-[1.375rem] font-mono text-muted-foreground text-xs leading-relaxed wrap-anywhere"
      onScroll={({ currentTarget: el }) => {
        followsRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END_PX;
      }}
      ref={ref}
    >
      <span className="text-foreground/80">$ {shell.command}</span>
      {"\n"}
      {plainTerminalText(output) || (shell.running ? "No output yet." : "No output.")}
    </pre>
  );
}

function ShellRow({
  sessionId,
  shell,
  open,
  onToggle,
}: {
  readonly sessionId: string;
  readonly shell: BackgroundShell;
  readonly open: boolean;
  readonly onToggle: () => void;
}) {
  const output = useShellOutput(sessionId, open || shell.running ? shell : null);
  const newest = open || !shell.running ? "" : lastTerminalLine(output);
  return (
    <div className={cn("rounded-md hover:bg-accent/60", open && "bg-accent/60")} data-shell-row={shell.id}>
      <div className="flex items-center pr-1">
        <button
          aria-expanded={open}
          className="flex min-h-8 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-2 text-left outline-hidden ring-ring focus-visible:ring-2"
          onClick={onToggle}
          type="button"
        >
          <StateDot shell={shell} />
          <span className="min-w-0 flex-1 truncate text-[13px] leading-5">{shell.description ?? shell.command}</span>
          <span className={cn("shrink-0 text-muted-foreground text-xs tabular-nums", failed(shell) && "text-destructive")}>
            <ShellStatus shell={shell} />
          </span>
        </button>
        {shell.running ? <StopButton sessionId={sessionId} shell={shell} /> : null}
      </div>
      {newest ? <p className="truncate pr-2 pb-1.5 pl-[1.375rem] font-mono text-muted-foreground text-xs">{newest}</p> : null}
      {open ? <ShellOutput output={output} shell={shell} /> : null}
    </div>
  );
}

export function ShellList({ sessionId, shells }: { readonly sessionId: string; readonly shells: readonly BackgroundShell[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const running = shells.filter((shell) => shell.running).length;
  return (
    <>
      <div className="flex min-h-8 items-center justify-between pr-1">
        <span className={cn(POPUP_LABEL_CLASS, "py-0")}>{running > 0 ? `${running} running` : "Nothing running"}</span>
        {running < shells.length ? (
          <Button
            className="text-muted-foreground hover:text-foreground"
            onClick={() => void clearFinishedShells(sessionId)}
            size="xs"
            type="button"
            variant="ghost"
          >
            Clear finished
          </Button>
        ) : null}
      </div>
      {shellsInOrder(shells).map((shell) => (
        <ShellRow
          key={shell.id}
          onToggle={() => setOpenId(shell.id === openId ? null : shell.id)}
          open={shell.id === openId}
          sessionId={sessionId}
          shell={shell}
        />
      ))}
    </>
  );
}
