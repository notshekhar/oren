/** The footer's list of a thread's family: what each is doing, the way into it, and its questions answered in place. */
import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";

import { useUnseenTurn } from "../../../lib/unseenThreads";
import { cn } from "../../../lib/utils";
import { loopSessionIdFor } from "../../../loop/handlers/dispatch";
import { PromptCards } from "../../chat/PromptCard";
import { ZedGitBranch } from "../../icons/zed";
import type { SidebarThreadRow } from "../sidebarThreads.logic";
import { AgentLogos } from "../threadList/AgentLogos";
import { isBranch, type HelperRow } from "../threadList/helpers.logic";
import { AskingMark, RelativeTime, UnseenMark } from "../threadList/RowMark";
import { useThreadActivity } from "../threadList/useThreadActivity";
import { WorkingDot } from "../threadList/WorkingDot";
import { ThreadTitleField } from "../ThreadTitleField";
import { useThreadRowActions, type ThreadRowActions } from "../useThreadRowActions";
import type { ThreadFamily } from "./threadFamily.logic";

interface ListContext {
  readonly openThreadId: string;
  readonly onOpen: () => void;
  readonly onMenu: ThreadRowActions["openContextMenu"];
  /** The thread whose title is a field right now. */
  readonly renaming: string | null;
  readonly onRenamed: () => void;
}

/** `children`: what stands at its right end. */
function FamilyLink({ row, list, children }: { row: SidebarThreadRow; list: ListContext; children: ReactNode }) {
  const active = row.id === list.openThreadId;
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[13px] leading-5 outline-hidden ring-ring [--row-surface:transparent] hover:bg-accent focus-visible:ring-2",
        active && "bg-accent",
      )}
      onClick={list.onOpen}
      onContextMenu={(event) => {
        // Preventing the default is what lets our own menu through.
        event.preventDefault();
        list.onMenu(row, { x: event.clientX, y: event.clientY });
      }}
      params={{ environmentId: row.environmentId, threadId: row.id }}
      to="/$environmentId/$threadId"
    >
      {row.kind === "branch" ? <ZedGitBranch aria-label="Branch" className="size-3 shrink-0 text-muted-foreground" role="img" /> : null}
      <AgentLogos agents={row.agents.slice(0, 1)} />
      {row.id === list.renaming ? (
        <ThreadTitleField autoFocus className="flex-1 px-1 text-[13px] leading-5" onDone={list.onRenamed} sessionId={loopSessionIdFor(row.id)} title={row.title} />
      ) : (
        <span className="min-w-0 flex-1 truncate">{row.title}</span>
      )}
      <span className="flex max-w-[45%] shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">{children}</span>
    </Link>
  );
}

function HelperStatus({ helper }: { helper: HelperRow }) {
  const sessionId = loopSessionIdFor(helper.row.id);
  const unseen = useUnseenTurn(sessionId);
  const activity = useThreadActivity(sessionId, helper.state === "working");
  if (helper.state === "asking") return <AskingMark />;
  if (helper.state === "working") {
    return (
      <>
        <span className="truncate">{activity.text}</span>
        <WorkingDot on />
      </>
    );
  }
  return unseen ? <UnseenMark unseen={unseen} /> : <RelativeTime iso={helper.row.updatedAt} />;
}

/** One of them, its questions under it. */
function FamilyMember({ helper, list }: { helper: HelperRow; list: ListContext }) {
  const { row, state } = helper;
  return (
    <div>
      <FamilyLink list={list} row={row}>
        <HelperStatus helper={helper} />
      </FamilyLink>
      {/* The open thread's own questions stand over its input already. */}
      {state === "asking" && row.id !== list.openThreadId ? (
        <PromptCards className="flex flex-col gap-2 pt-0.5 pr-2 pb-2 pl-6" sessionId={loopSessionIdFor(row.id)} />
      ) : null}
    </div>
  );
}

export function FamilyList({ family, openThreadId, onOpen }: { family: ThreadFamily; openThreadId: string; onOpen: () => void }) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const { openContextMenu } = useThreadRowActions(setRenaming);
  const list: ListContext = { openThreadId, onOpen, onMenu: openContextMenu, renaming, onRenamed: () => setRenaming(null) };
  const sections = [family.helpers.filter((helper) => !isBranch(helper)), family.helpers.filter(isBranch)];
  return (
    <>
      <FamilyLink list={list} row={family.main}>
        Main
      </FamilyLink>
      {sections
        .filter((section) => section.length > 0)
        .map((section) => (
          <div className="mt-1 border-border/60 border-t pt-1" key={section.some(isBranch) ? "branches" : "subthreads"}>
            {section.map((helper) => (
              <FamilyMember helper={helper} key={helper.row.id} list={list} />
            ))}
          </div>
        ))}
    </>
  );
}
