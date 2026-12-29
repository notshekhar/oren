/** An `app_save` call: the app's card, or a line while the agent is still building it. */
import type { LoopToolEntry } from "../loop/loopEntry";
import { AppCard } from "./AppCard";
import { appNameOf, savedAppOf } from "./appToolCall";

export function AppToolRow({ tool }: { readonly tool: LoopToolEntry }) {
  const saved = savedAppOf(tool);
  if (saved) return <AppCard saved={saved} />;
  // A draft that didn't work is part of the building, not something the person has to mend.
  return (
    <p className="py-0.5 text-[12.5px] text-muted-foreground" title={tool.isPartial ? undefined : tool.output}>
      {tool.isPartial ? <span className="animate-pulse font-medium">Building {appNameOf(tool)}…</span> : `Tried ${appNameOf(tool)}, and it needs another go`}
    </p>
  );
}
