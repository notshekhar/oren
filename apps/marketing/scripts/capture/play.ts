/** Lives the teapot's days: every finished turn is really sent and answered, then the last ones are left as the picture needs them. */
import { Database } from "bun:sqlite";
import { $ } from "bun";
import { type App, CLOCK_SHIFT_MS } from "./app";
import { DATABASE, TEAPOT } from "./places";
import { choicesOf } from "./seed";
import type { Step, Thread, Turn } from "./world/steps";

const MINUTE = 60_000;
const A_MOMENT_MS = 1_200;

const neverEnds = (steps: readonly Step[]): boolean => steps.some((step) => "busyWith" in step || "mayI" in step);
export const isRunning = (id: string): string => `window.loop.call("session.get", { sessionId: ${JSON.stringify(id)} }).then(({ running }) => running)`;

export const toFinish = (app: App, id: string, what = id): Promise<void> => app.until(`${isRunning(id)}.then((running) => !running)`, `the end of "${what}"`);

export async function send(app: App, thread: Thread, { you, steps }: Turn): Promise<void> {
  const { effort, mode } = thread.options ?? {};
  await app.call("session.send", { sessionId: thread.id, input: you, model: choicesOf(thread).model, ...(effort ? { thinking: effort } : {}), ...(mode ? { agent: mode } : {}) });
  if (neverEnds(steps)) return;
  await toFinish(app, thread.id, you);
  const { messages } = await app.call("session.messages", { sessionId: thread.id });
  const said = JSON.stringify(messages.at(-1));
  // It saves what the turn changed just after the end, and the next thread's edits don't belong in that.
  await Bun.sleep(A_MOMENT_MS);
  const isMeantToFail = steps.some((step) => "hitsLimitFor" in step || "fails" in step);
  if (!isMeantToFail && said.includes('"data-error"')) throw new Error(`"${you}" failed: ${said.slice(-600)}`);
}

/** The turns were all sent a moment ago; the threads say when they would have been. */
function backdate(threads: readonly Thread[]): void {
  const database = new Database(DATABASE);
  const update = database.prepare("UPDATE sessions SET last_prompt_at = ?, updated_at = ?, agents = ? WHERE id = ?");
  for (const { id, agent, before = [], minutesAgo } of threads) {
    const at = Date.now() + CLOCK_SHIFT_MS - minutesAgo * MINUTE;
    update.run(at, at, JSON.stringify([agent, ...before]), id);
  }
  database.close();
}

/** Every rename makes the window read its list again. A reload would too, but it forgets what the running threads are doing. */
async function showNewTimes(app: App, threads: readonly Thread[]): Promise<void> {
  const { id, title } = threads.at(-1)!;
  await app.call("session.rename", { sessionId: id, name: title });
}

/** Puts every thread at its place in the list. */
export async function tellTheTimes(app: App, threads: readonly Thread[]): Promise<void> {
  backdate(threads);
  await showNewTimes(app, threads);
}

/** Still at work, or waiting for you. */
const isUnfinished = ({ live }: Thread): boolean => !!live && neverEnds(live.steps);

export async function play(app: App, threads: readonly Thread[]): Promise<void> {
  const oldestFirst = threads.toSorted((a, b) => b.minutesAgo - a.minutesAgo);
  const news = oldestFirst.filter((thread) => thread.live && !isUnfinished(thread));
  const sendTurns = async (thread: Thread): Promise<void> => {
    for (const turn of thread.turns ?? []) await send(app, thread, turn);
  };
  for (const thread of oldestFirst) if (!news.includes(thread)) await sendTurns(thread);
  // Those are read. What ends from here on is news.
  await app.run(`localStorage.removeItem("oren.unseenThreads")`);
  await app.reload();
  await app.until(`!!document.querySelector("aside, [data-sidebar]")`, "the window");
  for (const thread of oldestFirst) if (isUnfinished(thread)) await send(app, thread, thread.live!);
  // All its turns in one go: oren counts whatever changed in the folder since the turn before, whoever changed it.
  for (const thread of news) {
    await sendTurns(thread);
    await send(app, thread, thread.live!);
  }
  await tellTheTimes(app, threads);
}

/** The folder as it was before anybody worked in it, for threads that all do the same work. */
export const tidyUp = async (): Promise<void> => void (await $`git checkout -q . && git clean -fdq`.cwd(TEAPOT));

/** For threads that begin the same: each finds the folder untouched. */
export async function playApart(app: App, threads: readonly Thread[]): Promise<void> {
  for (const thread of threads) {
    await tidyUp();
    for (const turn of thread.turns ?? []) await send(app, thread, turn);
  }
  await tellTheTimes(app, threads);
}
