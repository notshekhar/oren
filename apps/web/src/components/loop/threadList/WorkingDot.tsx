import { cn } from "../../../lib/utils";

/** The pulsing dot of an agent at work. Its space is kept when it is off, so a title never shifts. */
export function WorkingDot({ on, className }: { on: boolean; className?: string }) {
  return (
    <span
      aria-hidden={!on}
      aria-label={on ? "Working" : undefined}
      className={cn("size-1.5 shrink-0 rounded-full", on && "animate-status-pulse bg-sky-500 dark:bg-sky-300/80", className)}
      role={on ? "img" : undefined}
    />
  );
}
