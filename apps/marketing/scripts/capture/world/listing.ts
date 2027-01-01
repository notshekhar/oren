/** The list of the first screen a little later, with one thread that works, asks, finishes and fails. */
import type { Thread, Turn } from "./steps";
import { TEAPOT_THREADS } from "./teapot";

const drips: Thread = {
  id: "drips", title: "Stop the spout from dripping", agent: "claude-code", model: "opus", minutesAgo: 1,
  turns: [{ you: "The spout drips after every cup.", steps: [{ read: "src/kettle.ts" }, { say: "It pours until the very last drop. If it tips back a little sooner, the last drop stays inside." }] }],
};

/** What it is sent for each state its row can be in. */
export const MOMENTS: Readonly<Record<"working" | "asking" | "unseen" | "failed", Turn>> = {
  working: { you: "Tip it back sooner, then.", steps: [{ say: "Trying it with a full pot." }, { busyWith: "bun test --watch spout" }] },
  asking: { you: "Good. Clear out the old spouts too.", steps: [{ mayI: "rm -r src/spouts/old" }] },
  unseen: { you: "Is it dry now?", steps: [{ run: "bun test spout", prints: "6 pass" }, { say: "Not a drop. Ten cups, and the saucer stayed dry." }] },
  failed: { you: "Try it with the big pot as well.", steps: [{ read: "src/kettle.ts" }, { fails: "The API is overloaded. Try again in a moment." }] },
};

export const cycling: Thread = { ...drips, answers: Object.values(MOMENTS) };

/** Those who had something to say on the first screen are quiet here: one row is what this is about. */
export const LIST_THREADS: readonly Thread[] = [
  cycling,
  ...TEAPOT_THREADS.filter(({ id }) => id !== "spout").map(({ id, title, agent, model, before, minutesAgo }) => ({ id, title, agent, model, minutesAgo: minutesAgo + 20, ...(before && { before }) })),
];
