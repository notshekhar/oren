/**
 * The box an app's code runs in: a JavaScript of its own (QuickJS, compiled to
 * WebAssembly) with no files, no network, no processes and nothing of oren's.
 * It has its own modules and the few functions the prelude takes from `host`,
 * and that is the whole of its world, on every system alike.
 */
import { stripTypeScriptTypes } from "node:module";
import { posix } from "node:path";

import variant from "@jitl/quickjs-singlefile-cjs-release-sync";
import {
  newQuickJSWASMModuleFromVariant,
  shouldInterruptAfterDeadline,
  type QuickJSContext,
  type QuickJSHandle,
  type QuickJSRuntime,
} from "quickjs-emscripten-core";

import { SERVER_FILE, type AppDescription } from "./appCode.js";
import prelude from "./guestPrelude.js.txt" with { type: "text" };

const MEMORY_LIMIT = 128 * 1024 * 1024;
const STACK_LIMIT = 1024 * 1024;

/** What the box may ask of the outside. */
export interface GuestHost {
  /** A query as JSON in, its answer as JSON out. */
  readonly sql: (request: string) => string;
  readonly log: (level: string, text: string) => void;
  readonly uuid: () => string;
}

/** The app's own code failed; `where` is the message with its lines. */
export class GuestError extends Error {
  constructor(
    message: string,
    readonly where: string,
  ) {
    super(message);
  }
}

export class Guest {
  readonly #runtime: QuickJSRuntime;
  readonly #context: QuickJSContext;
  readonly #oren: QuickJSHandle;
  readonly #timeoutMs: number;

  private constructor(runtime: QuickJSRuntime, host: GuestHost, timeoutMs: number) {
    this.#runtime = runtime;
    this.#timeoutMs = timeoutMs;
    this.#context = runtime.newContext();
    this.#offer("__sql", (request = "") => host.sql(request));
    this.#offer("__log", (level = "", text = "") => host.log(level, text));
    this.#offer("__uuid", () => host.uuid());
    this.#oren = this.#settled(this.#context.evalCode(prelude, "oren.js"));
  }

  static async start(host: GuestHost, timeoutMs: number): Promise<Guest> {
    const runtime = (await newQuickJSWASMModuleFromVariant(variant)).newRuntime();
    runtime.setMemoryLimit(MEMORY_LIMIT);
    runtime.setMaxStackSize(STACK_LIMIT);
    return new Guest(runtime, host, timeoutMs);
  }

  /** Runs `server.ts`, which may import the other modules. */
  open(modules: Readonly<Record<string, string>>): AppDescription {
    const source = (name: string) => {
      const code = modules[name];
      if (code === undefined) throw new Error(`There is no ${name} in this app. It can import only its own files; there are no packages.`);
      return name.endsWith(".ts") ? withoutTypes(code, name) : code;
    };
    this.#runtime.setModuleLoader(source, (from, name) => (name.startsWith(".") ? posix.join(posix.dirname(from), name) : name));
    this.#startClock();
    using module = this.#settled(this.#context.evalCode(source(SERVER_FILE), SERVER_FILE, { type: "module" }));
    return JSON.parse(this.#ask("open", module)) as AppDescription;
  }

  call(action: string, input: string): string {
    this.#startClock();
    using name = this.#context.newString(action);
    using json = this.#context.newString(input);
    return this.#ask("call", name, json);
  }

  #startClock(): void {
    this.#runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + this.#timeoutMs));
  }

  #offer(name: string, run: (...args: string[]) => string | void): void {
    const context = this.#context;
    using fn = context.newFunction(name, (...args) => {
      const answer = run(...args.map((arg) => context.getString(arg)));
      return answer === undefined ? context.undefined : context.newString(answer);
    });
    context.setProp(context.global, name, fn);
  }

  #ask(method: "open" | "call", ...args: QuickJSHandle[]): string {
    using fn = this.#context.getProp(this.#oren, method);
    using answer = this.#settled(this.#context.callFunction(fn, this.#context.undefined, ...args));
    return this.#context.getString(answer);
  }

  /** The value, or what a promise came to: nothing outside can settle one later, so it is settled now or never. */
  #settled(result: ReturnType<QuickJSContext["evalCode"]>): QuickJSHandle {
    if (result.error) throw this.#errorOf(result.error);
    const jobs = this.#runtime.executePendingJobs();
    if (jobs.error) {
      result.value.dispose();
      throw this.#errorOf(jobs.error);
    }
    const state = this.#context.getPromiseState(result.value);
    if (state.type === "fulfilled") {
      if (!state.notAPromise) result.value.dispose();
      return state.value;
    }
    result.value.dispose();
    if (state.type === "rejected") throw this.#errorOf(state.error);
    throw new Error("It waits for something that never happens: there are no timers and no network here.");
  }

  #errorOf(handle: QuickJSHandle): Error {
    const thrown: unknown = this.#context.dump(handle);
    handle.dispose();
    if (typeof thrown !== "object" || thrown === null) return new Error(String(thrown));
    const { name, message, stack } = thrown as { name?: string; message?: string; stack?: string };
    if (name === "InternalError" && message === "interrupted") return new Error(`It ran for over ${this.#timeoutMs / 1000} s and was stopped. Look for a loop that never ends.`);
    const text = [name === "Error" ? "" : name, message].filter(Boolean).join(": ") || "It failed without saying why.";
    // Only the app's own lines help to find the mistake.
    const lines = (stack ?? "").split("\n").filter((line) => line.trim() !== "" && !line.includes("oren.js"));
    return new GuestError(text, [text, ...lines].join("\n"));
  }
}

/** Types are blanked out, so every line stays where the agent wrote it. */
function withoutTypes(code: string, file: string): string {
  try {
    return stripTypeScriptTypes(code);
  } catch (error) {
    throw new Error(`${file} isn't valid TypeScript, or uses an enum or a namespace, which can't run here: ${(error as Error).message}`);
  }
}
