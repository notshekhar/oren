/**
 * Threads talking to threads through oren's MCP tools, like Delta's.
 *
 * Subthreads are child threads an agent starts to hand work to another copy
 * of itself. A child always belongs to the thread that started it
 * (`parent_id`). It opens with its brief drawn as the parent's card and runs
 * on its own.
 *
 * Any thread can also read, message or wait on any other thread. Whoever
 * last sent a thread work hears back when its turn ends: a "Thread update"
 * message with its last reply goes through the sender's normal queue —
 * steered into a running turn when the agent can take it, run as its next
 * turn otherwise.
 */
import { randomUUID } from "node:crypto";

import type { TranscriptMessage, TranscriptPart } from "@oren/transcript";

import type { SessionRow, Store } from "../store/index.js";
import { modelId, splitModelId } from "./agentOptions.js";
import { threadTitle } from "./branches.js";
import { conversationText } from "./conversation.js";
import { saveThreadChoices, threadChoices } from "./choices.js";
import { choicesOf, effortOf, subthreadChoice, type SubthreadPick } from "./subthreadChoices.js";
import type { LiveSessions } from "./live.js";
import type { SendParams } from "./turns.js";

/** What subthreads need of the turn runner — the seam a test fakes. */
export interface TurnStarter {
  start(params: SendParams): void;
  running(sessionId: string): boolean;
  cancel(sessionId: string): Promise<unknown>;
}

export interface SubthreadDeps {
  readonly store: Store;
  readonly live: LiveSessions;
  readonly turns: TurnStarter;
  readonly now?: () => number;
}

export interface StartSubthread extends SubthreadPick {
  readonly prompt: string;
  readonly title?: string;
}

export interface ThreadView {
  readonly threadId: string;
  readonly title: string;
  readonly status: "running" | "idle";
  readonly agent: string;
  /** What its next turn runs on, when that was changed since its last one. */
  readonly nextModel?: string;
  /** The effort it runs at, when one was picked. */
  readonly effort?: string;
  /** Its latest reply, so far when it is still running. */
  readonly lastReply: string;
  /** Its last messages as text, when asked for. */
  readonly conversation?: string;
}

const effortField = (effort: string | undefined) => (effort ? { effort } : {});

/** Long replies are cut for the parent's card; `thread_read` gives the whole thing. */
const NOTICE_REPLY_LIMIT = 4000;

/** A message's reply text, when it is the agent's. */
export function replyText(message: TranscriptMessage | undefined): string {
  if (!message || message.role !== "assistant") return "";
  return message.parts
    .filter((part): part is Extract<TranscriptPart, { type: "text" }> => part.type === "text")
    .map((part) => part.text)
    .join("")
    .trim();
}

export class Subthreads {
  readonly #deps: SubthreadDeps;
  readonly #now: () => number;
  /**
   * Threads someone is waiting on, and who: the thread that started it or
   * last sent it work. A turn the person runs there themselves doesn't
   * report back.
   */
  readonly #awaited = new Map<string, string>();
  /** Who started each subthread, where that is not its parent: one a subthread started (see `start`). */
  readonly #starters = new Map<string, string>();
  #mailId = 0;

  constructor(deps: SubthreadDeps) {
    this.#deps = deps;
    this.#now = deps.now ?? Date.now;
  }

  /**
   * A subthread sits under the person's own thread, also when another
   * subthread starts it: a family is one flat list, never a tree. The thread
   * that started it still hears its reply.
   */
  start(starterId: string, input: StartSubthread): ThreadView {
    const starter = this.#row(starterId);
    const parentId = this.#familyHead(starter).id;
    const choice = subthreadChoice(this.#deps.store, starter, input);
    const { agentId, model: agentModel } = splitModelId(choice.model);
    const id = randomUUID();
    const title = input.title?.trim() || input.prompt.trim().split("\n")[0]!.slice(0, 80);
    this.#deps.store.sessions.create({ id, cwd: starter.cwd, provider: agentId, model: agentModel, parentId, kind: "subthread", name: title, worktreePath: starter.worktreePath, branch: starter.branch });
    saveThreadChoices(this.#deps.store.sessions, id, choicesOf(choice));
    this.#deps.live.status(id, "created");
    if (parentId !== starterId) this.#starters.set(id, starterId);
    this.#awaited.set(id, starterId);
    this.#deps.turns.start({
      sessionId: id,
      input: input.prompt,
      model: choice.model,
      ...(choice.effort ? { thinking: choice.effort } : {}),
      ...(choice.mode ? { mode: choice.mode } : {}),
      ...(choice.fast === undefined ? {} : { fast: choice.fast }),
      team: { kind: "spawn", from: { id: starter.id, title: threadTitle(starter) }, title },
    });
    return this.read(id);
  }

  /** A message for any other thread: drawn there as the sender's mail, and the sender hears its reply. */
  send(senderId: string, threadId: string, text: string): ThreadView {
    const sender = this.#row(senderId);
    this.#other(senderId, threadId);
    this.#awaited.set(threadId, senderId);
    this.#deps.turns.start({ sessionId: threadId, input: text, team: this.#mail(sender, "message", text) });
    return this.read(threadId);
  }

  /**
   * A message from a subthread up to the thread that started it — a
   * question, progress, a partial result. Drawn in the parent as the child's
   * mail and run through the parent's queue, like the report a finished turn
   * sends. Returns the parent, as the child sees it.
   */
  messageParent(childId: string, text: string): ThreadView {
    const child = this.#row(childId);
    if (child.kind !== "subthread" || !child.parentId) throw new Error("only a subthread can message the thread that started it");
    const parent = this.#row(this.#starters.get(childId) ?? child.parentId);
    if (parent.archivedAt !== null) throw new Error("the thread that started you is archived");
    const prompt = `Subthread "${threadTitle(child)}" (thread_id ${child.id}) sent you a message:\n\n${text}`;
    this.#deps.turns.start({ sessionId: parent.id, input: prompt, team: this.#mail(child, "message", text) });
    return this.#describe(parent);
  }

  /** Any thread as the tools show it; `last` adds its last messages as text. */
  read(threadId: string, last?: number): ThreadView {
    const thread = this.#deps.store.sessions.get(threadId);
    if (!thread) throw new Error(`no thread ${threadId}`);
    return this.#describe(thread, last);
  }

  #describe(thread: SessionRow, last?: number): ThreadView {
    const messages = this.#deps.live.get(thread.id).transcript.messages as readonly TranscriptMessage[];
    const agent = modelId(thread.lastProvider ?? thread.provider, thread.lastModel ?? thread.model);
    const choices = threadChoices(thread);
    return {
      threadId: thread.id,
      title: threadTitle(thread),
      status: this.#deps.turns.running(thread.id) ? "running" : "idle",
      agent,
      ...(choices && choices.model !== agent ? { nextModel: choices.model } : {}),
      ...effortField(effortOf(choices)),
      lastReply: replyText(messages.at(-1)),
      ...(last && last > 0 ? { conversation: conversationText(messages.slice(-last)) } : {}),
    };
  }

  /**
   * Stops a thread's running turn — only one the caller started or sent the
   * work it is doing: stopping is control over another thread, not talk.
   */
  async stop(callerId: string, threadId: string): Promise<ThreadView> {
    const thread = this.#other(callerId, threadId);
    if (!this.startedBy(callerId, thread) && this.#awaited.get(threadId) !== callerId) {
      throw new Error(`you can only stop a thread you started or sent work to; ${threadId} is neither`);
    }
    // Stopped on the caller's word: it doesn't need to hear back.
    this.#awaited.delete(threadId);
    await this.#deps.turns.cancel(threadId);
    return this.read(threadId);
  }

  /**
   * A turn ended somewhere: when someone was waiting on that thread and it
   * is now idle, they hear with the reply. Checked after the current tick,
   * so a held follow-up that starts the next turn right away doesn't produce
   * a notice for a thread that is still busy.
   */
  turnEnded(sessionId: string): void {
    if (!this.#awaited.has(sessionId)) return;
    setImmediate(() => {
      const waiterId = this.#awaited.get(sessionId);
      if (waiterId === undefined || this.#deps.turns.running(sessionId)) return;
      this.#awaited.delete(sessionId);
      const thread = this.#deps.store.sessions.get(sessionId);
      const waiter = this.#deps.store.sessions.get(waiterId);
      if (!thread || !waiter || waiter.archivedAt !== null) return;
      this.#report(waiter, thread);
    });
  }

  #report(waiter: SessionRow, thread: SessionRow): void {
    const view = this.read(thread.id);
    const reply = view.lastReply.length > NOTICE_REPLY_LIMIT ? `${view.lastReply.slice(0, NOTICE_REPLY_LIMIT)}…` : view.lastReply;
    const said = reply || "It ended without a reply.";
    const label = thread.kind === "subthread" && thread.parentId === waiter.id ? "Subthread" : "Thread";
    // The agent needs the thread id to answer; the card already says who it's from.
    const prompt = `${label} "${view.title}" (thread_id ${thread.id}) finished its turn.\n\n${reply ? `Its reply:\n\n${reply}` : said}`;
    this.#deps.turns.start({ sessionId: waiter.id, input: prompt, team: this.#mail(thread, "report", said) });
  }

  #mail(from: SessionRow, kind: "message" | "report", text: string) {
    const ref = { id: from.id, title: threadTitle(from) };
    return { kind: "mail", mail: [{ id: ++this.#mailId, from: ref, kind, text, ts: this.#now() }] };
  }

  /** Whether `callerId` started `thread`. Its parent did, unless this run of oren saw another thread do it. */
  startedBy(callerId: string, thread: SessionRow): boolean {
    return (this.#starters.get(thread.id) ?? thread.parentId) === callerId;
  }

  /** The thread at the top of `thread`'s family: up through what agents started, to one the person did. */
  #familyHead(thread: SessionRow): SessionRow {
    const seen = new Set([thread.id]);
    let head = thread;
    while (head.kind === "subthread" || head.kind === "subagent") {
      const above = head.parentId ? this.#deps.store.sessions.get(head.parentId) : null;
      if (!above || seen.has(above.id)) break;
      seen.add(above.id);
      head = above;
    }
    return head;
  }

  #row(sessionId: string): SessionRow {
    const row = this.#deps.store.sessions.get(sessionId);
    if (!row) throw new Error(`Unknown sessionId: ${sessionId}`);
    return row;
  }

  /** Another thread the caller can reach: talking to yourself would only loop. */
  #other(callerId: string, threadId: string): SessionRow {
    if (threadId === callerId) throw new Error("that is your own thread; thread_send and thread_stop reach other threads");
    const thread = this.#deps.store.sessions.get(threadId);
    if (!thread) throw new Error(`no thread ${threadId}`);
    if (thread.archivedAt !== null) throw new Error(`thread ${threadId} is archived`);
    return thread;
  }
}
