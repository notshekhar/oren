/**
 * Mini apps (desktop: src/miniApps): what each is called and looks like, and
 * whether it runs, kept current by the parts core sends: `app` on every change
 * of one, `app-data` when its data changed, `app-deleted`.
 */
import { APP_OPENING, appPageUrl, type AppDataChange, type AppLogLine, type AppVersion, type MiniApp } from "@oren/genui/app";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEffectEvent } from "~/hooks/useEffectEvent";

import { localImageUrl } from "../lib/localImage";
import { hostOfEnvironment } from "./machineHost";
import { machineIdOf } from "./machines";
import type { LoopEvent } from "./transport";

/** Of its own address, so a new version is a new page; `opening` is what it shares with the one before. It is served from the machine the app is on. */
export function appVersionUrl({ id, version }: MiniApp, environmentId: string | null, opening: string): string {
  return `${appPageUrl(id, machineIdOf(environmentId))}?v=${version}&${APP_OPENING}=${opening}`;
}

/** What a live part of this type carries, or null for every other event. */
function newsOf<T extends { readonly id: string }>({ part }: Pick<LoopEvent, "part">, type: string): T | null {
  const news = (part ?? {}) as { type?: unknown; data?: T };
  return news.type === type && typeof news.data?.id === "string" ? news.data : null;
}

/** The app a live `app` part carries, or null for every other event. */
export function appFromEvent(event: Pick<LoopEvent, "part">): MiniApp | null {
  return newsOf<MiniApp>(event, "app");
}

/** The app's picture in a theme, on the machine it is on; or one of a version it had. */
export function appPictureUrl({ pictures, version }: Pick<MiniApp, "pictures" | "version">, theme: "light" | "dark", environmentId: string | null): string {
  return `${localImageUrl(pictures[theme], machineIdOf(environmentId))}?v=${version}`;
}

export interface LiveApp {
  readonly app: MiniApp | null;
  readonly error: string | null;
  /** Starts it, again after it failed. How that went shows on `app`. */
  readonly start: () => void;
  readonly readLog: () => Promise<readonly AppLogLine[]>;
  readonly readVersions: () => Promise<readonly AppVersion[]>;
  /** Goes back to a version it had. */
  readonly restore: (version: number) => Promise<unknown>;
  /** Puts it in the trash, its data too. */
  readonly remove: () => Promise<unknown>;
}

const DELETED = "It was deleted.";

/** Why an app can't be shown. One on another machine may only be out of reach, which its error says. */
export function missingAppText(name: string, error: string, environmentId: string | null): string {
  return machineIdOf(environmentId) === null ? `${name} is gone.` : `Couldn't open ${name}: ${error}`;
}

/** One app, on the machine `environmentId` is on. */
export function useMiniApp(id: string, environmentId: string | null): LiveApp {
  const host = useMemo(() => hostOfEnvironment(environmentId), [environmentId]);
  const [app, setApp] = useState<MiniApp | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // News that comes while the first read is on its way is newer than its answer.
    let isRead = false;
    const take = (next: MiniApp) => {
      isRead = true;
      setApp(next);
    };
    const off = host.onEvent((event) => {
      const next = appFromEvent(event);
      if (next?.id === id) take(next);
      if (newsOf(event, "app-deleted")?.id === id) {
        isRead = true;
        setError(DELETED);
      }
    });
    host.call<MiniApp>("app.get", { id }).then(
      (answer) => !isRead && take(answer),
      (cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)),
    );
    return () => {
      isRead = true;
      off();
    };
  }, [host, id]);

  const start = useCallback(() => void host.call("app.start", { id }).catch(() => undefined), [host, id]);
  const readLog = useCallback(() => host.call<readonly AppLogLine[]>("app.log", { id }), [host, id]);
  const readVersions = useCallback(() => host.call<readonly AppVersion[]>("app.versions", { id }), [host, id]);
  const restore = useCallback((version: number) => host.call("app.restore", { id, version }), [host, id]);
  const remove = useCallback(() => host.call("app.delete", { id }), [host, id]);
  return { app, error, start, readLog, readVersions, restore, remove };
}

/** Hears when an action changed the app's data. */
export function useAppDataChange(id: string, environmentId: string | null, onChange: (change: AppDataChange) => void): void {
  const host = useMemo(() => hostOfEnvironment(environmentId), [environmentId]);
  const heard = useEffectEvent((event: LoopEvent) => {
    const change = newsOf<AppDataChange>(event, "app-data");
    if (change?.id === id) onChange(change);
  });
  useEffect(() => host.onEvent((event) => heard(event)), [host]);
}

/** Long enough to be a look at the app, and not the pointer on its way past. */
const HOVER_MS = 80;

export interface HoverHandlers {
  readonly onPointerEnter: () => void;
  readonly onPointerLeave: () => void;
}

/** Starts an app when the pointer rests on what opens it, so that it runs by the time it is clicked. */
export function useStartOnHover(environmentId: string | null): (app: MiniApp | null) => HoverHandlers {
  const host = useMemo(() => hostOfEnvironment(environmentId), [environmentId]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (app) => ({
    onPointerEnter: () => {
      if (app?.state !== "stopped") return;
      timer.current = setTimeout(() => void host.call("app.start", { id: app.id }).catch(() => undefined), HOVER_MS);
    },
    onPointerLeave: () => clearTimeout(timer.current),
  });
}

export interface LiveApps {
  /** The last changed first; null until they are read. */
  readonly apps: readonly MiniApp[] | null;
  readonly error: string | null;
}

/** The apps with one of them in its newer state. */
export function withApp(apps: readonly MiniApp[], app: MiniApp): readonly MiniApp[] {
  return [app, ...apps.filter(({ id }) => id !== app.id)].toSorted((a, b) => b.updatedAt - a.updatedAt);
}

/** What a piece of news does to the list, or null when it is about something else. */
function listChange(event: LoopEvent): ((apps: readonly MiniApp[]) => readonly MiniApp[]) | null {
  const app = appFromEvent(event);
  if (app) return (apps) => withApp(apps, app);
  const deleted = newsOf(event, "app-deleted");
  return deleted && ((apps) => apps.filter(({ id }) => id !== deleted.id));
}

/** Every app on the machine `environmentId` is on. */
export function useMiniApps(environmentId: string | null): LiveApps {
  const host = useMemo(() => hostOfEnvironment(environmentId), [environmentId]);
  const [live, setLive] = useState<LiveApps>({ apps: null, error: null });

  useEffect(() => {
    let isGone = false;
    const news: ((apps: readonly MiniApp[]) => readonly MiniApp[])[] = [];
    const off = host.onEvent((event) => {
      const change = listChange(event);
      if (!change) return;
      news.push(change);
      setLive(({ apps, error }) => ({ apps: apps && change(apps), error }));
    });
    host.call<readonly MiniApp[]>("app.list").then(
      // News that came while the list was on its way is newer than the list.
      (apps) => !isGone && setLive({ apps: news.reduce((list, change) => change(list), apps), error: null }),
      (cause: unknown) => !isGone && setLive({ apps: null, error: cause instanceof Error ? cause.message : String(cause) }),
    );
    return () => {
      isGone = true;
      off();
    };
  }, [host]);
  return live;
}
