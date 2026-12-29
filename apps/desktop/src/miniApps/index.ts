/**
 * Mini apps (docs: mini-apps): small tools an agent makes and the person
 * keeps. Each is a page, a `server.ts` with actions, and its own database.
 */
import { rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

import { APP_COLORS, APP_ICONS, appPageUrl, type AppLogLine, type MiniApp } from "@oren/genui/app";

import type { MiniAppRow, MiniApps as MiniAppStore } from "../store/index.js";
import type { MiniAppFace } from "../store/miniApps.js";
import { AppFiles, changedCode, type AppCode, type CodeChange } from "./appFiles.js";
import type { AppRuntime } from "./appProcess.js";
import type { AppAction } from "./appCode.js";
import { AppRunner, describeAppError } from "./runner.js";

export interface AppShot {
  readonly png: Buffer;
  readonly console: readonly { readonly level: string; readonly text: string }[];
}

/** Draws a running app's page out of sight and takes its picture (window/pagePreview.ts). */
export type AppPreview = (url: string, appearance: "light" | "dark") => Promise<AppShot>;

export interface MiniAppsOptions {
  /** Where every app has its folder (`~/.oren/apps`). */
  readonly root: string;
  readonly store: MiniAppStore;
  readonly runtime: AppRuntime;
  readonly preview: AppPreview;
  readonly changed: (app: MiniApp) => void;
  readonly idleMs?: number | undefined;
}

export interface ActionTry {
  readonly action: string;
  readonly input: unknown;
}

export interface AppDraft {
  /** The app to change; a new one without it. */
  readonly id?: string | undefined;
  readonly sessionId: string;
  readonly face: Partial<MiniAppFace>;
  readonly files: CodeChange;
  /** Actions to do before the picture is taken. */
  readonly tries: readonly ActionTry[];
}

/** How a draft did. Without an `app` it was not saved, and `problem` says why. */
export interface SaveOutcome {
  readonly app: MiniApp | null;
  readonly problem: string | null;
  readonly actions: readonly AppAction[];
  readonly answers: readonly { readonly action: string; readonly answer: string }[];
  readonly log: readonly AppLogLine[];
  /** In the light theme, then the dark one; none when it didn't start. */
  readonly shots: readonly AppShot[];
}

const DRAFTS = "drafts";

export class MiniApps {
  readonly #options: MiniAppsOptions;
  readonly #runner: AppRunner;
  /** Drafts being tried, by the id their page is served under. */
  readonly #drafts = new Map<string, AppFiles>();
  /** One save at a time: two of one app would each undo the other. */
  #saving: Promise<unknown> = Promise.resolve();

  constructor(options: MiniAppsOptions) {
    this.#options = options;
    this.#runner = new AppRunner(options.runtime, (id) => this.#announce(id), options.idleMs);
  }

  list(): MiniApp[] {
    return this.#options.store.list().map((row) => this.#seen(row));
  }

  get(id: string): MiniApp {
    return this.#seen(this.#row(id));
  }

  log(id: string): readonly AppLogLine[] {
    return this.#runner.log(id);
  }

  /** Its files, for the agent that will change them. */
  code(id: string): Promise<AppCode> {
    return this.#files(this.#row(id).id).readCode();
  }

  async start(id: string): Promise<readonly AppAction[]> {
    return this.#runner.start(id, this.#filesOf(id));
  }

  /** Does an action. `input` and the answer are JSON. */
  async call(id: string, action: string, input: string): Promise<string> {
    return this.#runner.call(id, this.#filesOf(id), action, input);
  }

  async pageFile(id: string, path: string): Promise<Buffer | null> {
    return this.#filesOf(id).readPageFile(path);
  }

  save(draft: AppDraft): Promise<SaveOutcome> {
    const saved = this.#saving.then(() => this.#save(draft));
    this.#saving = saved.catch(() => undefined);
    return saved;
  }

  /** What an oren that ended mid-save left. Only for the one oren that runs in this folder. */
  removeLeftDrafts(): Promise<void> {
    return rm(join(this.#options.root, DRAFTS), { recursive: true, force: true });
  }

  stop(): void {
    this.#runner.killAll();
  }

  /**
   * The new code is tried first, away from the app: on a copy of its data, in
   * a window nobody sees. Only code that starts, does what was tried and
   * draws without errors takes the app's place.
   */
  async #save({ id, sessionId, face, files, tries }: AppDraft): Promise<SaveOutcome> {
    const current = id === undefined ? null : this.#row(id);
    const appId = current?.id ?? randomUUID();
    const target = this.#files(appId);
    const nextFace = faceOf(face, current);
    const code = changedCode(current ? await target.readCode() : {}, files);
    // Its data is copied next, and a file being written to can't be.
    await this.#runner.stop(appId);

    const draftId = randomUUID();
    const draft = new AppFiles(join(this.#options.root, DRAFTS, draftId));
    this.#drafts.set(draftId, draft);
    try {
      await draft.writeCode(code);
      await draft.copyDataFrom(target);
      const tried = await this.#try(draftId, draft, tries);
      if (tried.problem !== null) return { ...tried, app: null };
      await target.takeCodeFrom(draft);
      // Used while the draft was tried, it runs again, on the old code.
      await this.#runner.forget(appId);
      await target.takePicturesFrom(draft);
      const app = this.#seen(this.#options.store.save(appId, sessionId, nextFace));
      this.#options.changed(app);
      return { ...tried, app };
    } finally {
      this.#drafts.delete(draftId);
      await this.#runner.forget(draftId);
      await draft.delete();
    }
  }

  async #try(id: string, files: AppFiles, tries: readonly ActionTry[]): Promise<Omit<SaveOutcome, "app">> {
    const answers: { action: string; answer: string }[] = [];
    let actions: readonly AppAction[] = [];
    let shots: readonly AppShot[] = [];
    let problem: string | null = null;
    try {
      actions = await this.#runner.start(id, files);
      for (const { action, input } of tries) answers.push({ action, answer: await this.#runner.call(id, files, action, JSON.stringify(input ?? {})) });
      shots = await Promise.all((["light", "dark"] as const).map((theme) => this.#picture(id, files, theme)));
      const errors = shots[0]!.console.filter(({ level }) => level === "error");
      if (errors.length > 0) problem = `The page has errors:\n${errors.map(({ text }) => text).join("\n")}`;
    } catch (error) {
      problem = describeAppError(error);
    }
    return { problem, actions, answers, log: this.#runner.log(id), shots };
  }

  async #picture(id: string, files: AppFiles, theme: "light" | "dark"): Promise<AppShot> {
    const shot = await this.#options.preview(appPageUrl(id), theme);
    await writeFile(files.pictures[theme], shot.png);
    return shot;
  }

  #announce(id: string): void {
    const row = this.#options.store.get(id);
    if (row) this.#options.changed(this.#seen(row));
  }

  #row(id: string): MiniAppRow {
    const row = this.#options.store.get(id);
    if (!row) throw new Error(`There is no app ${id}.`);
    return row;
  }

  /** Of an app, or a draft being tried. */
  #filesOf(id: string): AppFiles {
    return this.#drafts.get(id) ?? this.#files(this.#row(id).id);
  }

  #files(id: string): AppFiles {
    return new AppFiles(join(this.#options.root, id));
  }

  #seen(row: MiniAppRow): MiniApp {
    return { ...row, ...this.#runner.status(row.id), pictures: this.#files(row.id).pictures };
  }
}

/** The face an app gets: what was given, else what it had. */
function faceOf(given: Partial<MiniAppFace>, current: MiniAppRow | null): MiniAppFace {
  const name = given.name ?? current?.name;
  if (!name) throw new Error("A new app needs a name.");
  const icon = given.icon ?? current?.icon ?? "sparkles";
  const color = given.color ?? current?.color ?? "blue";
  if (!APP_ICONS.includes(icon)) throw new Error(`icon must be one of ${APP_ICONS.join(", ")}`);
  if (!APP_COLORS.includes(color)) throw new Error(`color must be one of ${APP_COLORS.join(", ")}`);
  return { name, about: given.about ?? current?.about ?? "", icon, color };
}
