/** The steps of a dialog that asks one thing after another, as t3code draws them. */
import { CheckIcon } from "lucide-react";

import { cn } from "~/lib/utils";

export function WizardSteps({
  steps,
  current,
  summaries,
  disabled,
  onStepChange,
}: {
  readonly steps: readonly string[];
  readonly current: number;
  /** What was picked in each step, shown once it is past. */
  readonly summaries: readonly (string | null)[];
  readonly disabled: boolean;
  readonly onStepChange: (step: number) => void;
}) {
  return (
    <ol
      aria-label="Progress"
      className="mt-1 grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-muted/50 p-1 ring-1 ring-black/5 dark:bg-white/4 dark:ring-white/5"
    >
      {steps.map((step, index) => {
        const isPast = index < current;
        const isCurrent = index === current;
        const summary = isPast ? summaries[index] : null;
        return (
          <li className="min-w-0" key={step}>
            <button
              aria-current={isCurrent ? "step" : undefined}
              aria-label={`${step}, step ${index + 1}${summary ? `, ${summary}` : ""}`}
              className={cn(
                "flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-default disabled:hover:bg-transparent",
                isCurrent && "bg-card shadow-xs ring-1 ring-black/5 ring-inset dark:bg-white/6 dark:shadow-none dark:ring-white/5",
              )}
              disabled={disabled}
              onClick={() => onStepChange(index)}
              type="button"
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full text-xs font-medium tabular-nums ring-1",
                  isPast && "bg-primary text-primary-foreground ring-primary",
                  isCurrent && "bg-primary/10 text-primary ring-primary/30",
                  !isPast && !isCurrent && "bg-card text-muted-foreground ring-black/10 dark:bg-white/5 dark:ring-white/10",
                )}
              >
                {isPast ? <CheckIcon className="size-3.5" /> : index + 1}
              </span>
              <span className={cn("min-w-0 truncate text-sm font-medium", isCurrent ? "text-foreground" : "text-muted-foreground")}>
                {summary ? `${step}: ${summary}` : step}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
