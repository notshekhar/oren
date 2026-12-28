/** A message another thread sent while the agent works: its sender's card from the start, never a bubble of the person's. */
import { describe, expect, it } from "vitest";

import { countQueued } from "../../components/chat/composer/countQueued";
import { deriveWorkingLabel } from "../../components/chat/timeline/workingLabel";
import { loopTeamOf } from "../../components/loop/loopEntry";
import { deriveTimelineEntries, deriveWorkLogEntries } from "../../session-logic";
import { type LoopEventPart, renderTranscript } from "./renderTranscript.ts";

const PET = { id: "01PET", title: "oren pet" };
const team = { kind: "mail", mail: [{ id: 1, from: PET, kind: "message", text: "Two additions for the plan", ts: 1_700_000_002_000 }] };
const opened: LoopEventPart = { type: "user-message", data: { id: "m1", text: "start", ts: 1_700_000_001_000 } };
const mail = { id: "m2", text: "Two additions for the plan", ts: 1_700_000_002_000, team };
const typed: LoopEventPart = { type: "user-queued", data: { id: "m3", text: "and mine", ts: 1_700_000_003_000 } };

const render = (events: readonly LoopEventPart[]) => renderTranscript({ events, running: true });
const userTexts = (view: Awaited<ReturnType<typeof render>>) =>
  view.rows.flatMap((row) => (row.kind === "message" && row.message.role === "user" ? [row.message.text] : []));
const cards = (view: Awaited<ReturnType<typeof render>>) =>
  view.rows.flatMap((row) => (row.kind === "work" ? row.groupedEntries.flatMap((entry) => loopTeamOf(entry) ?? []) : []));

describe("mail from another thread in the queue", () => {
  it("waits as its sender's card, beside what the person typed", async () => {
    const view = await render([opened, { type: "user-queued", data: mail }, typed]);

    expect(userTexts(view)).toEqual(["start", "and mine"]);
    expect(cards(view)).toMatchObject([{ kind: "mail", queued: true, mail: [{ from: { title: "oren pet" }, text: "Two additions for the plan" }] }]);
  });

  it("is the same card, no longer waiting, once the agent reads it", async () => {
    const view = await render([opened, { type: "user-queued", data: mail }, { type: "user-message", data: mail }]);

    expect(userTexts(view)).toEqual(["start"]);
    expect(cards(view)).toHaveLength(1);
    expect(cards(view)[0]?.queued).toBeUndefined();
  });

  it("counts with the person's own waiting messages", async () => {
    const view = await render([opened, { type: "user-queued", data: mail }]);

    expect(countQueued({ messages: [], activities: view.activities as never })).toBe(1);
  });

  it("does not hide what the turn is doing", async () => {
    const call: LoopEventPart = { type: "tool-call", data: { toolCallId: "t1", toolName: "bash", input: { command: "ls" } } };
    const labelOf = async (events: readonly LoopEventPart[]) =>
      deriveWorkingLabel(deriveTimelineEntries([], [], deriveWorkLogEntries((await render(events)).activities)));

    const alone = await labelOf([opened, call]);
    expect(alone).toBeDefined();
    expect(await labelOf([opened, call, { type: "user-queued", data: mail }])).toBe(alone);
  });
});
