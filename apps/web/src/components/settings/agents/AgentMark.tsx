import { iconFromUrl, providerPresentation } from "../../../loop/providers";
import { cn } from "~/lib/utils";

/** An agent's logo in its frame, or the start of its name when it has none. */
export function AgentMark({ id, name, icon, className }: { id: string; name?: string; icon?: string | undefined; className?: string }) {
  const presentation = providerPresentation(id);
  const Mark = icon ? iconFromUrl(icon) : presentation.icon;
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted/30 text-foreground/80",
        className,
      )}
    >
      {Mark ? <Mark className="size-4" /> : <span className="text-[11px] font-medium">{(name ?? presentation.label).slice(0, 2)}</span>}
    </span>
  );
}
