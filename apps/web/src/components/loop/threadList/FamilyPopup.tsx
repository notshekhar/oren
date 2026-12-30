/** A thread's helpers and branches as a list over the sidebar: what each is doing, and the way into it. */
import type { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { Link } from "@tanstack/react-router";
import type { RefObject } from "react";

import { cn } from "../../../lib/utils";
import { useUnseenTurn } from "../../../lib/unseenThreads";
import { loopSessionIdFor } from "../../../loop/handlers/dispatch";
import { Popover, PopoverPopup } from "../../ui/popover";
import type { SidebarThreadRow } from "../sidebarThreads.logic";
import { AgentLogos } from "./AgentLogos";
import { FAMILY_BUTTON } from "./FamilyButton";
import type { HelperRow } from "./helpers.logic";
import { AskingMark, RelativeTime, UnseenMark } from "./RowMark";
import { WorkingDot } from "./WorkingDot";

type OpenMenu = (row: SidebarThreadRow, position: { x: number; y: number }) => void;

function HelperStatus({ helper }: { helper: HelperRow }) {
  const unseen = useUnseenTurn(loopSessionIdFor(helper.row.id));
  if (helper.state === "asking") return <AskingMark />;
  if (helper.state === "working") {
    return (
      <>
        working
        <WorkingDot on className="mx-[5px]" />
      </>
    );
  }
  return unseen ? <UnseenMark unseen={unseen} /> : <RelativeTime iso={helper.row.updatedAt} />;
}

function HelperItem({
  helper,
  active,
  onOpen,
  onContextMenu,
}: {
  helper: HelperRow;
  active: boolean;
  onOpen: () => void;
  onContextMenu: OpenMenu;
}) {
  const { row, depth } = helper;
  return (
    <Link
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-[13px] leading-5 outline-hidden ring-ring [--row-surface:transparent] hover:bg-accent focus-visible:ring-2",
        active && "bg-accent",
      )}
      onClick={onOpen}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onContextMenu(row, { x: event.clientX, y: event.clientY });
      }}
      params={{ environmentId: row.environmentId, threadId: row.id }}
      style={{ paddingInlineStart: `${8 + depth * 14}px` }}
      to="/$environmentId/$threadId"
    >
      <AgentLogos agents={row.agents.slice(0, 1)} />
      <span className="min-w-0 flex-1 truncate">{row.title}</span>
      <span className="flex shrink-0 items-center text-[11px] text-muted-foreground tabular-nums">
        <HelperStatus helper={helper} />
      </span>
    </Link>
  );
}

function FamilySection({
  label,
  rows,
  activeThreadId,
  onContextMenu,
  onOpen,
}: {
  label: string;
  rows: readonly HelperRow[];
  activeThreadId: string | null;
  onContextMenu: OpenMenu;
  onOpen: () => void;
}) {
  if (rows.length === 0) return null;
  return (
    <section aria-label={label}>
      <h4 className="px-2 pt-1 pb-0.5 text-[11px] text-muted-foreground">{label}</h4>
      {rows.map((helper) => (
        <HelperItem
          active={helper.row.id === activeThreadId}
          helper={helper}
          key={helper.row.id}
          onContextMenu={onContextMenu}
          onOpen={onOpen}
        />
      ))}
    </section>
  );
}

export function FamilyPopup({
  helpers,
  branches,
  anchor,
  open,
  onOpenChange,
  activeThreadId,
  onContextMenu,
}: {
  helpers: readonly HelperRow[];
  branches: readonly HelperRow[];
  /** The parent's row, which the list opens under. */
  anchor: RefObject<HTMLElement | null>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeThreadId: string | null;
  onContextMenu: OpenMenu;
}) {
  const rest = { activeThreadId, onContextMenu, onOpen: () => onOpenChange(false) };
  const change = (next: boolean, { reason, event }: PopoverPrimitive.Root.ChangeEventDetails) => {
    // The button's own click closes the list; closing here too would let that click open it again.
    if (reason === "outside-press" && (event.target as Element).closest(FAMILY_BUTTON) && anchor.current?.contains(event.target as Node)) return;
    onOpenChange(next);
  };
  return (
    <Popover onOpenChange={change} open={open}>
      <PopoverPopup
        align="start"
        anchor={anchor}
        aria-label="Subthreads and branches"
        className="w-72"
        side="bottom"
        // Eight and a half rows: half a row says there is more below.
        viewportClassName="max-h-[min(15.5rem,var(--available-height))] p-1"
      >
        <FamilySection label="Subthreads" rows={helpers} {...rest} />
        <FamilySection label="Branches" rows={branches} {...rest} />
      </PopoverPopup>
    </Popover>
  );
}
