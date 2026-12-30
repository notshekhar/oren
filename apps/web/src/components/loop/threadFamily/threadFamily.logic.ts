/**
 * The family of the open thread: the thread it all started from, and every
 * subthread, subagent and branch that came out of it. Open one of them and it
 * is still the same family, so the footer's list goes both ways.
 */
import type { EnvironmentThreadShell } from "@loop/runtime/state/models";

import { classifySidebarThread, type SidebarThreadOptions, type SidebarThreadRow } from "../sidebarThreads.logic";
import { helperRows, type HelperRow } from "../threadList/helpers.logic";

export interface ThreadFamily {
  readonly main: SidebarThreadRow;
  readonly helpers: readonly HelperRow[];
}

function headOf(open: EnvironmentThreadShell, byId: ReadonlyMap<string, EnvironmentThreadShell>): EnvironmentThreadShell {
  const seen = new Set<string>([open.id]);
  let head = open;
  while (head.parentThreadId) {
    const above = byId.get(head.parentThreadId);
    if (!above || seen.has(above.id)) break;
    seen.add(above.id);
    head = above;
  }
  return head;
}

/** Null when the thread is alone, or not in `threads` (a draft). */
export function threadFamilyOf(
  threads: readonly EnvironmentThreadShell[],
  open: { readonly environmentId: string; readonly threadId: string },
  options: SidebarThreadOptions,
): ThreadFamily | null {
  const here = threads.filter(({ environmentId, archivedAt, id }) => environmentId === open.environmentId && (archivedAt === null || id === open.threadId));
  const byId = new Map<string, EnvironmentThreadShell>(here.map((thread) => [thread.id, thread]));
  const opened = byId.get(open.threadId);
  if (!opened) return null;
  const head = headOf(opened, byId);
  const childrenOf = Map.groupBy(here, ({ parentThreadId }) => parentThreadId ?? null);
  const members = new Map([[head.id as string, head]]);
  // A Map's iteration also reaches what is added on the way, so this walks the whole family.
  for (const id of members.keys()) {
    for (const child of childrenOf.get(id as typeof head.id) ?? []) {
      members.set(child.id, child);
    }
  }
  members.delete(head.id);
  if (members.size === 0) return null;
  const rowOf = (thread: EnvironmentThreadShell) => classifySidebarThread(thread, options);
  return {
    main: rowOf(head),
    helpers: helperRows([...members.values()].map(rowOf)),
  };
}
