/**
 * Runs mini apps: starts one the first time it is asked something, and stops
 * it when nobody has asked anything for a while. An app keeps nothing in
 * memory between two actions, so neither is ever noticed.
 */
import type { AppLogLine, AppState } from "@oren/genui/app";

import type { AppFiles } from "./appFiles.js";
import { AppError, AppProcess, type AppRuntime } from "./appProcess.js";
import type { AppAction } from "./appCode.js";
import type { ActionAnswer } from "./appWorker.js";

export const APP_IDLE_MS = 5 * 60_000;
/** The last lines are the ones that explain what went wrong. */
const LOG_LINES = 200;
const LOG_LINE_CHARS = 2_000;

export interface AppStatus {
  readonly state: AppState;
  readonly error: string | null;
}

interface Running {
  readonly process: AppProcess;
  readonly actions: Promise<readonly AppAction[]>;
  idle: NodeJS.Timeout | undefined;
}

export class AppRunner {
  readonly #runtime: AppRuntime;
  readonly #changed: (id: string) => void;
  readonly #idleMs: number;
  readonly #running = new Map<string, Running>();
  /** When the process each app last had is gone. */
  readonly #ended = new Map<string, Promise<void>>();
  readonly #status = new Map<string, AppStatus>();
  readonly #logs = new Map<string, AppLogLine[]>();

  constructor(runtime: AppRuntime, changed: (id: string) => void, idleMs = APP_IDLE_MS) {
    this.#runtime = runtime;
    this.#changed = changed;
    this.#idleMs = idleMs;
  }

  status(id: string): AppStatus {
    return this.#status.get(id) ?? { state: "stopped", error: null };
  }

  log(id: string): readonly AppLogLine[] {
    return this.#logs.get(id) ?? [];
  }

  /** Its actions, once it runs. `isNewCode`: see AppStart. */
  start(id: string, files: AppFiles, isNewCode = false): Promise<readonly AppAction[]> {
    return this.#using(id, files, isNewCode).actions;
  }

  /**
   * `input` and the answer are JSON. An app that failed to start is not tried
   * again by this, only by `start`: its page asks on every load, and loads
   * again on every start.
   */
  async call(id: string, files: AppFiles, action: string, input: string): Promise<ActionAnswer> {
    const { state, error: why } = this.status(id);
    if (state === "failed") throw new Error(`The app didn't start: ${why}`);
    const running = this.#using(id, files);
    await running.actions;
    try {
      return await running.process.call(action, input);
    } catch (error) {
      this.#write(id, { at: Date.now(), level: "error", text: `${action}: ${describeAppError(error)}` });
      throw error;
    }
  }

  /** Resolves once its process is gone, also one that was ended for failing: until then Windows deletes none of its files. */
  async stop(id: string): Promise<void> {
    const running = this.#running.get(id);
    if (running) {
      this.#leave(id, running);
      await running.process.stop();
    }
    await this.#ended.get(id);
  }

  /** Stops an app and forgets how it did: a draft that is done with, or an app whose code was replaced. */
  async forget(id: string): Promise<void> {
    await this.stop(id);
    this.#status.delete(id);
    this.#logs.delete(id);
    this.#ended.delete(id);
  }

  /** At quit there is no time to wait. SQLite undoes what was half done. */
  killAll(): void {
    for (const [id, running] of this.#running) {
      this.#leave(id, running);
      running.process.kill();
    }
  }

  #using(id: string, files: AppFiles, isNewCode = false): Running {
    const current = this.#running.get(id);
    const running = current && !current.process.isOver ? current : this.#launch(id, files, isNewCode);
    clearTimeout(running.idle);
    running.idle = setTimeout(() => void this.stop(id), this.#idleMs);
    running.idle.unref?.();
    return running;
  }

  #launch(id: string, files: AppFiles, isNewCode: boolean): Running {
    const process = new AppProcess(this.#runtime, (line) => this.#write(id, line));
    const running: Running = {
      process,
      actions: files.readModules().then((modules) => process.open({ modules, database: files.database, isNewCode })),
      idle: undefined,
    };
    this.#running.set(id, running);
    this.#ended.set(id, process.ended);
    this.#become(id, { state: "starting", error: null });
    running.actions.then(
      () => this.#isCurrent(id, running) && this.#become(id, { state: "running", error: null }),
      (error: unknown) => this.#failed(id, running, error),
    );
    void process.ended.then(() => this.#leave(id, running));
    return running;
  }

  #failed(id: string, running: Running, error: unknown): void {
    if (!this.#isCurrent(id, running)) return;
    const text = describeAppError(error);
    this.#write(id, { at: Date.now(), level: "error", text });
    this.#leave(id, running, { state: "failed", error: text });
    running.process.kill();
  }

  /** From here on it is not this app's process any more; the next question starts another. */
  #leave(id: string, running: Running, status: AppStatus = { state: "stopped", error: null }): void {
    if (!this.#isCurrent(id, running)) return;
    clearTimeout(running.idle);
    this.#running.delete(id);
    this.#become(id, status);
  }

  #isCurrent(id: string, running: Running): boolean {
    return this.#running.get(id) === running;
  }

  #become(id: string, status: AppStatus): void {
    this.#status.set(id, status);
    this.#changed(id);
  }

  #write(id: string, line: AppLogLine): void {
    const lines = this.#logs.get(id) ?? [];
    this.#logs.set(id, [...lines, { ...line, text: line.text.slice(0, LOG_LINE_CHARS) }].slice(-LOG_LINES));
  }
}

/** With the app's own lines, when its code is what failed. */
export function describeAppError(error: unknown): string {
  if (error instanceof AppError && error.where !== "") return error.where;
  return error instanceof Error ? error.message : String(error);
}
