/** One quiet line about the thread, over the footer: what is up, and what can be done about it. */
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "~/lib/utils";
import { Button } from "../ui/button";

export type NoticeVariant = "default" | "error" | "info" | "success" | "warning";

/** Only the icon takes the colour: the words are read, not flagged. */
const ICON_COLOR = {
  default: "text-muted-foreground",
  error: "text-destructive",
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
} as const satisfies Record<NoticeVariant, string>;

export interface NoticeContent {
  readonly variant: NoticeVariant;
  readonly icon: ReactNode;
  readonly title: ReactNode;
  readonly description?: ReactNode;
  readonly actions?: ReactNode;
  readonly dismissLabel?: string;
}

export function Notice({
  notice,
  onDismiss,
  dismissing = false,
  className,
  children,
}: {
  notice: NoticeContent;
  onDismiss?: (() => void) | undefined;
  dismissing?: boolean;
  className?: string | undefined;
  /** Stands at its end, before the ×. */
  children?: ReactNode;
}) {
  const { variant, icon, title, description, actions, dismissLabel = "Dismiss" } = notice;
  return (
    <div
      className={cn(
        "alert-glass pointer-events-auto flex min-h-9 w-fit max-w-full items-center gap-2 rounded-lg border border-border/70 py-1 pr-1.5 pl-3 text-[13px] leading-5",
        "transition-[opacity,translate] duration-200 ease-out starting:translate-y-1 starting:opacity-0 motion-reduce:transition-none",
        className,
      )}
      data-notice={variant}
      role={variant === "error" ? "alert" : "status"}
    >
      <span aria-hidden className={cn("flex shrink-0 items-center [&>svg]:size-3.5", ICON_COLOR[variant])}>
        {icon}
      </span>
      <div className="line-clamp-3 min-w-0 pr-1.5 wrap-anywhere">
        <span className="mr-1.5 font-medium text-foreground">{title}</span>
        {description ? <span className="text-muted-foreground">{description}</span> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
      {children}
      {onDismiss ? (
        <Button aria-label={dismissLabel} disabled={dismissing} onClick={onDismiss} size="icon-xs" variant="ghost">
          <XIcon />
        </Button>
      ) : null}
    </div>
  );
}
