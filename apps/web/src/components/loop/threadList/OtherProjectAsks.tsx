/** The threads of the machine's other projects that wait on you: none may sit blocked in a folder you aren't looking at. */
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { Popover, PopoverPopup, PopoverTrigger } from "../../ui/popover";
import type { SidebarThreadRow } from "../sidebarThreads.logic";
import { AgentLogos } from "./AgentLogos";

export function OtherProjectAsks({
  rows,
  projectTitle,
}: {
  rows: readonly SidebarThreadRow[];
  projectTitle: (row: SidebarThreadRow) => string;
}) {
  const [open, setOpen] = useState(false);
  if (rows.length === 0) return null;
  const label = `${rows.length} ${rows.length === 1 ? "thread" : "threads"} in other projects ${rows.length === 1 ? "waits" : "wait"} on you`;
  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger
        aria-label={label}
        className="flex h-5 min-w-5 shrink-0 cursor-pointer items-center justify-center rounded-full bg-amber-500/15 px-1.5 font-medium text-[10.5px] text-amber-600 tabular-nums outline-hidden ring-ring hover:bg-amber-500/25 focus-visible:ring-2 dark:text-amber-400"
      >
        {rows.length}
      </PopoverTrigger>
      <PopoverPopup align="end" className="w-72" side="bottom" viewportClassName="p-1">
        <p className="px-2 pt-1 pb-1.5 text-[11px] text-muted-foreground">Waiting on you in other projects</p>
        {rows.map((row) => (
          <Link
            className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-[13px] leading-5 outline-hidden ring-ring [--row-surface:transparent] hover:bg-accent focus-visible:ring-2"
            key={`${row.environmentId}:${row.id}`}
            onClick={() => setOpen(false)}
            params={{ environmentId: row.environmentId, threadId: row.id }}
            to="/$environmentId/$threadId"
          >
            <AgentLogos agents={row.agents.slice(0, 1)} />
            <span className="min-w-0 flex-1 truncate">{row.title}</span>
            <span className="max-w-24 shrink-0 truncate text-[11px] text-muted-foreground">{projectTitle(row)}</span>
          </Link>
        ))}
      </PopoverPopup>
    </Popover>
  );
}
