/**
 * A thread's error, as a snackbar: floated over the bottom of the canvas,
 * above the footer bar, so it never moves the conversation or the input.
 *
 * It goes by itself after a few seconds (or on ×). Hiding it only hides it —
 * the thread's error state stays as it was (the send logic reads it) — and an
 * error already shown for a thread is not shown again when the thread is
 * reopened.
 */
import { CircleAlertIcon } from "lucide-react";
import { memo, useEffect, useState } from "react";

import { plainError } from "~/lib/plainError";
import { cn } from "~/lib/utils";
import { Notice } from "./Notice";
import { READING_COLUMN } from "./TimelineGutter";

const SHOWN_FOR_MS = 7000;
const seen = new Set<string>();

export const ThreadErrorBanner = memo(function ThreadErrorBanner({
  error,
  threadKey,
  bottomInset,
}: {
  error: string | null;
  /** Which thread the error belongs to, so reopening it does not replay it. */
  threadKey: string;
  /** The footer bar's height: the snackbar sits just above it. */
  bottomInset: number;
}) {
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    if (!error) {
      setShown(null);
      return;
    }
    const key = `${threadKey}\u0000${error}`;
    if (seen.has(key)) return;
    seen.add(key);
    setShown(error);
    const timer = window.setTimeout(() => setShown(null), SHOWN_FOR_MS);
    return () => window.clearTimeout(timer);
  }, [error, threadKey]);

  if (!shown) return null;
  return (
    <div className={cn(READING_COLUMN.className, "pointer-events-none absolute inset-x-0 z-40")} style={{ bottom: bottomInset + 6 }}>
      <Notice
        className="max-w-3xl"
        notice={{ variant: "error", icon: <CircleAlertIcon />, title: plainError(shown), dismissLabel: "Dismiss error" }}
        onDismiss={() => setShown(null)}
      />
    </div>
  );
});
