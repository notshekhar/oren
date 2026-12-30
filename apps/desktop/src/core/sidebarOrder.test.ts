/** What the sidebar's list goes by: when the person last wrote, and which threads a page always holds. */
import { expect, test } from "bun:test";

import { harness, newThread, replyScript, waitFor } from "./testing.js";
import type { OrenCore } from "./index.js";

interface Row {
  readonly id: string;
  readonly running: boolean;
  readonly lastPromptAt: number;
  readonly agents?: readonly string[];
}

const list = async (core: OrenCore, params: object = {}) => (await core.call("session.list", { order: "prompt", ...params })) as Row[];
const ids = async (core: OrenCore, params?: object) => (await list(core, params)).map((row) => row.id);

/** Threads made in the same millisecond would have no order. */
async function threadsApart(core: OrenCore, count: number): Promise<string[]> {
  const made: string[] = [];
  for (let i = 0; i < count; i++) {
    made.push(await newThread(core));
    await Bun.sleep(2);
  }
  return made;
}

test("mail from another thread runs a turn but leaves the thread where the person left it", async () => {
  const { core, ended } = harness(replyScript);
  const [first, second] = (await threadsApart(core, 2)) as [string, string];
  const send = core.mcpTools.find((tool) => tool.name === "thread_send")!;
  // The thread mailed runs a turn, and its reply runs one in the sender.
  const answered = Promise.all([ended(first), ended(second)]);
  await send.run({ thread_id: first, message: "from the other thread" }, { sessionId: second });
  await answered;
  expect(await ids(core)).toEqual([second, first]);

  const done = ended(first);
  await core.call("session.send", { sessionId: first, input: "from the person" });
  await done;
  expect(await ids(core)).toEqual([first, second]);
  expect((await list(core))[0]!.agents).toEqual(["claude-code"]);
  await core.stop();
});

test("a thread mid-turn is listed however old, and a message queued in it moves it up", async () => {
  let finish: () => void = () => {};
  const firstTurn = new Promise<void>((resolve) => (finish = resolve));
  const { core, notes } = harness(async () => {
    await firstTurn;
    return { stopReason: "end_turn" };
  });
  const turnsEnded = () => notes.filter((note) => (note.params as { running?: boolean }).running === false).length;
  const [old] = (await threadsApart(core, 1)) as [string];
  await core.call("session.send", { sessionId: old, input: "work for long" });
  await Bun.sleep(2);
  const [newer, newest] = (await threadsApart(core, 2)) as [string, string];
  expect(await ids(core, { limit: 1 })).toEqual([newest, old]);
  expect(await ids(core, { limit: 1, cwd: "/elsewhere" })).toEqual([]);

  await core.call("session.send", { sessionId: old, input: "and this" });
  expect(notes.at(-1)).toMatchObject({ method: "session.status", params: { sessionId: old, change: "prompted" } });
  expect(await ids(core)).toEqual([old, newest, newer]);
  finish();
  // The queued message is a turn of its own: this agent can't be steered.
  await waitFor(() => turnsEnded() === 2);
  await core.stop();
});
