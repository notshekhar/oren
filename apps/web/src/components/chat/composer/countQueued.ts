import type { Thread } from "../../../types";
import { isQueuedTeamActivity } from "../../../loop/handlers/thread/teamActivity";

/** Messages the agent has not taken in yet: the person's own, and those other threads sent. */
export function countQueued({ messages, activities }: Pick<Thread, "messages" | "activities">): number {
  return messages.filter((message) => message.queued === true).length + activities.filter(isQueuedTeamActivity).length;
}
