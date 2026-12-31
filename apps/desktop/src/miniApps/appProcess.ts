/** A running mini app, from oren's side: its process (appWorker.ts), asked to open and to do its actions. */
import { fork, type ChildProcess } from "node:child_process";

import type { AppLogLine } from "@oren/genui/app";

import { withDeadline } from "../databases/deadline.js";
import type { ActionAnswer, AppReply, AppRequest } from "./appWorker.js";
import type { AppAction } from "./appCode.js";

/** How long an action may take. The box stops the app's own code by then. */
const ACTION_TIMEOUT_MS = 10_000;
/** A query can't be stopped from the box, so past this many times that the process is ended. */
const HARD_TIMEOUT_FACTOR = 1.5;

type Ask = AppRequest extends infer Request ? (Request extends AppRequest ? Omit<Request, "id"> : never) : never;

interface Waiting {
  readonly resolve: (value: unknown) => void;
  readonly reject: (error: Error) => void;
}

export interface AppRuntime {
  /** appWorker.ts, as the app's build or a test has it. */
  readonly worker: string;
  /** Runs it: oren's own executable, as Node. */
  readonly execPath: string;
  /** ACTION_TIMEOUT_MS by default. */
  readonly actionTimeoutMs?: number;
}

export interface AppStart {
  readonly modules: Readonly<Record<string, string>>;
  readonly database: string;
  /** Just written by an agent, so its schema must have every step that has run; a saved app's may be older than its data. */
  readonly isNewCode: boolean;
}

/** An action, or the start, went wrong; `where` has the app's own lines, when its code is what failed. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly where: string,
  ) {
    super(message);
  }
}

export class AppProcess {
  readonly #child: ChildProcess;
  readonly #waiting = new Map<number, Waiting>();
  readonly #timeoutMs: number;
  readonly #log: (line: AppLogLine) => void;
  #lastId = 0;
  /** Settles when the process has ended, whatever ended it. */
  readonly ended: Promise<void>;
  #isOver = false;
  /** What was asked last; a process answers in order, so with it everything is answered. */
  #lastAnswer: Promise<unknown> = Promise.resolve();

  constructor({ worker, execPath, actionTimeoutMs = ACTION_TIMEOUT_MS }: AppRuntime, log: (line: AppLogLine) => void) {
    this.#timeoutMs = actionTimeoutMs;
    this.#log = log;
    this.#child = fork(worker, [], { execPath, execArgv: [], env: bareEnvironment(), stdio: ["ignore", "ignore", "ignore", "ipc"] });
    this.#child.on("message", (reply: AppReply) => this.#take(reply));
    this.ended = new Promise((resolve) => {
      const over = () => {
        this.#isOver = true;
        for (const { reject } of this.#waiting.values()) reject(new Error("The app stopped before it was done."));
        this.#waiting.clear();
        resolve();
      };
      this.#child.on("error", over);
      this.#child.on("exit", over);
    });
  }

  /** Whether it can't be asked anything any more. */
  get isOver(): boolean {
    return this.#isOver;
  }

  open(start: AppStart): Promise<readonly AppAction[]> {
    return this.#ask({ kind: "open", ...start, timeoutMs: this.#timeoutMs }) as Promise<readonly AppAction[]>;
  }

  /** `input` and the answer are JSON. */
  call(action: string, input: string): Promise<ActionAnswer> {
    return this.#ask({ kind: "call", action, input }) as Promise<ActionAnswer>;
  }

  /** Lets what is running finish, then ends. */
  async stop(): Promise<void> {
    await this.#lastAnswer.catch(() => undefined);
    if (this.#child.connected) this.#child.disconnect();
    const timer = setTimeout(() => this.kill(), this.#timeoutMs * HARD_TIMEOUT_FACTOR);
    await this.ended;
    clearTimeout(timer);
  }

  kill(): void {
    // Now, not when the system says so: nothing may be asked in between.
    this.#isOver = true;
    this.#child.kill("SIGKILL");
  }

  #ask(ask: Ask): Promise<unknown> {
    if (this.#isOver || !this.#child.connected) return Promise.reject(new Error("The app has stopped."));
    const id = ++this.#lastId;
    const answer = new Promise<unknown>((resolve, reject) => {
      this.#waiting.set(id, { resolve, reject });
      this.#child.send({ ...ask, id });
    });
    this.#lastAnswer = answer;
    return withDeadline(answer, this.#timeoutMs * HARD_TIMEOUT_FACTOR, () => this.kill(), "The app");
  }

  #take(reply: AppReply): void {
    if ("log" in reply) return this.#log({ at: Date.now(), level: reply.level === "error" ? "error" : "info", text: reply.log });
    const waiting = this.#waiting.get(reply.id);
    this.#waiting.delete(reply.id);
    if ("error" in reply) waiting?.reject(new AppError(reply.error, reply.where));
    else waiting?.resolve(reply.value);
  }
}

/** Nothing of the person's environment, which holds their keys: only what Node needs to start and to know the time. */
function bareEnvironment(): NodeJS.ProcessEnv {
  const { TZ, SystemRoot } = process.env;
  return { ELECTRON_RUN_AS_NODE: "1", ...(TZ === undefined ? {} : { TZ }), ...(SystemRoot === undefined ? {} : { SystemRoot }) };
}
