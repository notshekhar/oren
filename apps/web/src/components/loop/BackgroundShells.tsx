/**
 * The footer's mark for the commands an agent left running, the way Delta
 * shows them. It opens the list of them (ShellList.tsx).
 */
import { memo } from "react";

import { cn } from "~/lib/utils";
import { type BackgroundShell, useBackgroundShells } from "../../loop/backgroundShells";
import { ComposerControl } from "../chat/ComposerControl";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { ShellList } from "./ShellList";

/**
 * Delta's mark for a thread with a background shell: a rounded square whose
 * bottom-right corner is cut open for a dot, with a prompt chevron inside.
 * Blue while something runs, muted (and dotless) once all are done.
 */
export function ShellBadge({
  running,
  className,
  label,
}: {
  readonly running: boolean;
  readonly className?: string;
  readonly label?: string;
}) {
  return (
    <svg
      aria-label={label}
      role={label ? "img" : undefined}
      aria-hidden={label ? undefined : true}
      viewBox="0 0 16 16"
      fill="none"
      className={cn(
        "size-4 shrink-0",
        running ? "text-blue-600 dark:text-blue-400" : "text-muted-foreground",
        className,
      )}
    >
      <path
        d={
          running
            ? "M14.25 9.25V4.75a3 3 0 0 0-3-3h-6.5a3 3 0 0 0-3 3v6.5a3 3 0 0 0 3 3h4.5"
            : "M14.25 11.25v-6.5a3 3 0 0 0-3-3h-6.5a3 3 0 0 0-3 3v6.5a3 3 0 0 0 3 3h6.5a3 3 0 0 0 3-3Z"
        }
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M4.9 5.1 6.9 6.85 4.9 8.6"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {running ? <circle cx="13" cy="13" r="2.1" fill="currentColor" opacity="0.7" /> : null}
    </svg>
  );
}

function countLabel(shells: readonly BackgroundShell[]): string {
  const running = shells.filter((shell) => shell.running).length;
  if (running > 0) return `${running} terminal${running === 1 ? "" : "s"} running`;
  return `${shells.length} finished terminal${shells.length === 1 ? "" : "s"}`;
}

export const BackgroundShells = memo(function BackgroundShells({ sessionId }: { readonly sessionId: string }) {
  const shells = useBackgroundShells(sessionId);
  if (shells.length === 0) return null;

  return (
    <>
      <Popover>
        <PopoverTrigger
          render={
            <ComposerControl
              aria-label={`Background terminals: ${countLabel(shells)}`}
              className="shrink-0"
              title={countLabel(shells)}
              type="button"
            />
          }
        >
          <ShellBadge running={shells.some((shell) => shell.running)} />
        </PopoverTrigger>
        <PopoverPopup
          align="end"
          aria-label="Background terminals"
          className="w-[min(34rem,calc(100vw-2rem))]"
          side="top"
          // From the window's height: `--available-height` is no length while the popup is measured.
          viewportClassName="max-h-[min(36rem,calc(100vh-5rem))] p-1"
        >
          <ShellList sessionId={sessionId} shells={shells} />
        </PopoverPopup>
      </Popover>
      {/* Delta's rule between the shells and the context ring. */}
      <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-border" />
    </>
  );
});
