/** An agent's mark beside its name, with none of Settings' frame around it. */
import { iconFromUrl, providerPresentation } from "../../loop/providers";
import { cn } from "../../lib/utils";

export interface GlyphAgent {
  readonly kind: string;
  readonly icon?: string | undefined;
}

export function AgentGlyph({ agent, className }: { readonly agent: GlyphAgent; readonly className?: string }) {
  const Mark = agent.icon ? iconFromUrl(agent.icon) : providerPresentation(agent.kind).icon;
  return Mark ? <Mark aria-hidden className={cn("size-4 shrink-0 text-foreground/80", className)} /> : null;
}
