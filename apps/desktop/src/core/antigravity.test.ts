/** What Gemini needs of oren's core, through an agent that behaves as Antigravity 1.6.4 was measured to. */
import { describe, expect, test } from "bun:test";
import type { QuotaPool } from "@agentclientprotocol/sdk/unstable";
import type { TranscriptMessage } from "@oren/transcript";

import { ANTIGRAVITY, recordInstall } from "../agents/registry.js";
import { openStore } from "../store/index.js";
import { harness, newThread, replyScript, update, type FakeAgent, type Script } from "./testing.js";

const PLAN: QuotaPool[] = [{ poolId: "plan", meters: [{ meterId: "gemini-5h", usedPercent: 10 }] }];
const agentRow = (rows: unknown, agentId: string) => (rows as { agentId: string; pools?: unknown }[]).find((row) => row.agentId === agentId);

describe("stop, then send", () => {
  const slowFirst: Script = async (events, acp, prompt) => {
    if (prompt.endsWith("one")) return new Promise(() => {});
    update(acp, events, { sessionUpdate: "agent_message_chunk", content: { type: "text", text: "hello" } });
    return { stopReason: "end_turn" };
  };

  async function stopThenSend(whenStopped: FakeAgent["whenStopped"]) {
    const run = harness(slowFirst, undefined, { stopGraceMs: 5, stuckStopMs: 5, configure: (agent) => void (agent.whenStopped = whenStopped) });
    const id = await newThread(run.core);
    const stopped = run.ended(id);
    await run.core.call("session.send", { sessionId: id, input: "one" });
    await Bun.sleep(5);
    await run.core.call("session.cancel", { sessionId: id });
    await stopped;
    const done = run.ended(id);
    await run.core.call("session.send", { sessionId: id, input: "two" });
    return { ...run, id, done };
  }

  test("the next message waits until the agent has really stopped", async () => {
    const stop = Promise.withResolvers<boolean>();
    const { core, agents, done } = await stopThenSend(() => stop.promise);
    await Bun.sleep(10);
    const prompts = () => agents[0]!.calls.filter((call) => call.startsWith("prompt"));
    expect(prompts()).toHaveLength(1);
    stop.resolve(true);
    await done;
    expect(prompts()).toHaveLength(2);
    await core.stop();
  });

  test("an agent that never stops is started again, and the thread goes on", async () => {
    const { core, id, agents, done } = await stopThenSend(async () => false);
    await done;
    expect(agents).toHaveLength(2);
    expect(agents[1]!.calls[0]).toBe("reopen acp-1");
    const { messages } = (await core.call("session.messages", { sessionId: id })) as { messages: TranscriptMessage[] };
    expect(messages.at(-1)?.parts.at(-1)).toMatchObject({ type: "text", text: "hello" });
    await core.stop();
  });
});

describe("plan limits read outside the adapter", () => {
  test("they are shown without starting the agent, and a fresh reading is not read again", async () => {
    let reads = 0;
    const { core, agents } = harness(replyScript, undefined, {
      readQuota: (agentId) => (agentId === "codex-cli" ? (reads++, Promise.resolve(PLAN)) : undefined),
    });
    expect(agentRow(await core.call("quota.status", { agentId: "codex-cli" }), "codex-cli")?.pools).toEqual(PLAN);
    expect(agentRow(await core.call("quota.status", { agentId: "codex-cli" }), "codex-cli")?.pools).toEqual(PLAN);
    expect([reads, agents.length]).toEqual([1, 0]);
    await core.stop();
  });
});

describe("Antigravity's harmless tools", () => {
  test("a checklist and a question run without asking; a command still asks", async () => {
    const answers: unknown[] = [];
    const run = harness(async (events, acp) => {
      for (const name of ["update_steps", "ask_question"]) {
        const toolCall = { toolCallId: name, name, kind: "other" as const, title: `Run ${name}` };
        const options = [{ optionId: "allow", name: "Allow", kind: "allow_once" as const }];
        answers.push(await events.requestPermission({ sessionId: acp, toolCall, options }, new AbortController().signal));
      }
      const command = { toolCallId: "c", name: "run_command", kind: "execute" as const, title: "rm x" };
      void events.requestPermission({ sessionId: acp, toolCall: command, options: [] }, new AbortController().signal);
      return { stopReason: "end_turn" };
    });
    const store = openStore(run.path);
    recordInstall(store.settings, ANTIGRAVITY, {
      registryId: ANTIGRAVITY, version: "1", distribution: "binary", command: "x", args: [], env: {}, node: false, installedAt: 0, name: "Antigravity",
    });
    store.db.close();
    const id = await newThread(run.core);
    const done = run.ended(id);
    await run.core.call("session.send", { sessionId: id, input: "go", model: `${ANTIGRAVITY}/gemini-helium` });
    await done;
    expect(answers).toEqual(Array(2).fill({ outcome: { outcome: "selected", optionId: "allow" } }));
    const asked = run.notes.filter((note) => JSON.stringify(note.params).includes("rm x"));
    expect(asked.length).toBeGreaterThan(0);
    await run.core.stop();
  });
});
