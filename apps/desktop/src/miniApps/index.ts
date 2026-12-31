/**
 * Mini apps (docs: mini-apps): small tools an agent makes and the person
 * keeps. Each is a page, a `server.ts` with actions, and its own database.
 */
import { rename, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

import { APP_COLORS, APP_ICONS, appPageUrl, type AppDataChange, type AppLogLine, type AppVersion, type MiniApp } from "@oren/genui/app";

import type { MiniAppRow, MiniApps as MiniAppStore } from "../store/index.js";
import type { MiniAppFace } from "../store/miniApps.js";
import { AppFiles, changedCode, type AppCode, type CodeChange } from "./appFiles.js";
import type { AppRuntime } from "./appProcess.js";
import { AppVersions } from "./appVersions.js";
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
  readonly dataChanged: (change: AppDataChange) => void;
  readonly deleted: (id: string) => void;
  /** Puts a folder in the system's trash. */
  readonly trash: (path: string) => Promise<void>;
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

/** What takes the app's place, once it was tried. */
interface NextApp {
  /** Null for a new app. */
  readonly current: MiniAppRow | null;
  readonly sessionId: string | null;
  readonly face: MiniAppFace;
  readonly code: AppCode;
  readonly tries: readonly ActionTry[];
  /** Not a version the app had before. */
  readonly isNewCode: boolean;
}

const DRAFTS = "drafts";

export class MiniApps {
  readonly #options: MiniAppsOptions;
  readonly #runner: AppRunner;
  /** Drafts being tried, by the id their page is served under. */
  readonly #drafts = new Map<string, AppFiles>();
  /** One change at a time: two of one app would each undo the other. */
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

  /** Does an action, for one of the app's pages or an agent. `input` and the answer are JSON. */
  async call(id: string, action: string, input: string, page: string | null = null): Promise<string> {
    const { answer, wrote } = await this.#runner.call(id, this.#filesOf(id), action, input);
    if (wrote && !this.#drafts.has(id)) this.#options.dataChanged({ id, page });
    return answer;
  }

  /** The versions it had before, the last one first. */
  async versions(id: string): Promise<readonly AppVersion[]> {
    return new AppVersions(this.#files(this.#row(id).id)).list();
  }

  async pageFile(id: string, path: string): Promise<Buffer | null> {
    return this.#filesOf(id).readPageFile(path);
  }

  /**
   * The new code is tried first, away from the app: on a copy of its data, in
   * a window nobody sees. Only code that starts, does what was tried and
   * draws without errors takes the app's place.
   */
  save({ id, sessionId, face, files, tries }: AppDraft): Promise<SaveOutcome> {
    return this.#inTurn(async () => {
      const current = id === undefined ? null : this.#row(id);
      const code = changedCode(current ? await this.#files(current.id).readCode() : {}, files);
      return this.#replace({ current, sessionId, face: faceOf(face, current), code, tries, isNewCode: true });
    });
  }

  /** Goes back to a version it had, on the data it has now. That is tried first as well, and today's version is kept like any other. */
  restore(id: string, version: number): Promise<MiniApp> {
    return this.#inTurn(async () => {
      const current = this.#row(id);
      const { face, files } = await new AppVersions(this.#files(id)).read(version);
      const { app, problem } = await this.#replace({ current, sessionId: current.sessionId, face, code: await files.readCode(), tries: [], isNewCode: false });
      if (!app) throw new Error(`Version ${version} doesn't work with the data the app has now. ${problem}`);
      return app;
    });
  }

  /** Puts the app in the system's trash, its data too. */
  delete(id: string): Promise<void> {
    return this.#inTurn(async () => {
      const { name } = this.#row(id);
      const { root } = this.#files(id);
      await this.#runner.forget(id);
      // By its name, or nobody would know it among what else is there.
      const named = join(this.#options.root, `${name.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "App"} (oren app ${id.slice(0, 8)})`);
      await rename(root, named);
      try {
        await this.#options.trash(named);
      } catch (error) {
        await rename(named, root);
        throw error;
      }
      this.#options.store.delete(id);
      this.#options.deleted(id);
    });
  }

  /** What an oren that ended mid-save left. Only for the one oren that runs in this folder. */
  removeLeftDrafts(): Promise<void> {
    return rm(join(this.#options.root, DRAFTS), { recursive: true, force: true });
  }

  stop(): void {
    this.#runner.killAll();
  }

  /** One change of an app after the other. */
  #inTurn<T>(change: () => Promise<T>): Promise<T> {
    const done = this.#saving.then(change);
    this.#saving = done.catch(() => undefined);
    return done;
  }

  async #replace({ current, sessionId, face, code, tries, isNewCode }: NextApp): Promise<SaveOutcome> {
    const appId = current?.id ?? randomUUID();
    const target = this.#files(appId);
    // Its data is copied next, and a file being written to can't be.
    await this.#runner.stop(appId);

    const draftId = randomUUID();
    const draft = new AppFiles(join(this.#options.root, DRAFTS, draftId));
    this.#drafts.set(draftId, draft);
    try {
      await draft.writeCode(code);
      await draft.copyDataFrom(target);
      const tried = await this.#try(draftId, draft, tries, isNewCode);
      if (tried.problem !== null) return { ...tried, app: null };
      if (current) await new AppVersions(target).keep(target, current);
      await target.takeCodeFrom(draft);
      // Used while the draft was tried, it runs again, on the old code.
      await this.#runner.forget(appId);
      await target.takePicturesFrom(draft);
      const app = this.#seen(this.#options.store.save(appId, sessionId, face));
      this.#options.changed(app);
      return { ...tried, app };
    } finally {
      this.#drafts.delete(draftId);
      await this.#runner.forget(draftId);
      await draft.delete();
    }
  }

  async #try(id: string, files: AppFiles, tries: readonly ActionTry[], isNewCode: boolean): Promise<Omit<SaveOutcome, "app">> {
    const answers: { action: string; answer: string }[] = [];
    let actions: readonly AppAction[] = [];
    let shots: readonly AppShot[] = [];
    let problem: string | null = null;
    try {
      actions = await this.#runner.start(id, files, isNewCode);
      for (const { action, input } of tries) answers.push({ action, answer: (await this.#runner.call(id, files, action, JSON.stringify(input ?? {}))).answer });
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
