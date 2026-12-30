/**
 * Mini apps (desktop: src/miniApps): what each is called and looks like, and
 * whether it runs, kept current by the `app` part core sends on every change.
 */
import { appPageUrl, type AppLogLine, type MiniApp } from "@oren/genui/app";
import { useCallback, useEffect, useMemo, useState } from "react";

import { localImageUrl } from "../lib/localImage";
import { hostOfEnvironment } from "./machineHost";
import { machineIdOf } from "./machines";
import type { LoopEvent } from "./transport";

/** Of its own address, so a new version is a new page. It is served from the machine the app is on. */
export function appVersionUrl({ id, version }: MiniApp, environmentId: string | null): string {
  return `${appPageUrl(id, machineIdOf(environmentId))}?v=${version}`;
}

/** The app a live `app` part carries, or null for every other event. */
export function appFromEvent({ part }: Pick<LoopEvent, "part">): MiniApp | null {
  const { type, data } = (part ?? {}) as { type?: unknown; data?: MiniApp };
  return type === "app" && typeof data?.id === "string" ? data : null;
}

/** The app's picture in a theme, on the machine it is on. */
export function appPictureUrl({ pictures, version }: MiniApp, theme: "light" | "dark", environmentId: string | null): string {
  return `${localImageUrl(pictures[theme], machineIdOf(environmentId))}?v=${version}`;
}

export interface LiveApp {
  readonly app: MiniApp | null;
  readonly error: string | null;
  /** Starts it, again after it failed. How that went shows on `app`. */
  readonly start: () => void;
  readonly readLog: () => Promise<readonly AppLogLine[]>;
}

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
  return { app, error, start, readLog };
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

/** Every app on the machine `environmentId` is on. */
export function useMiniApps(environmentId: string | null): LiveApps {
  const host = useMemo(() => hostOfEnvironment(environmentId), [environmentId]);
  const [live, setLive] = useState<LiveApps>({ apps: null, error: null });

  useEffect(() => {
    let isGone = false;
    const news: MiniApp[] = [];
    const off = host.onEvent((event) => {
      const app = appFromEvent(event);
      if (!app) return;
      news.push(app);
      setLive(({ apps, error }) => ({ apps: apps && withApp(apps, app), error }));
    });
    host.call<readonly MiniApp[]>("app.list").then(
      // News that came while the list was on its way is newer than the list.
      (apps) => !isGone && setLive({ apps: news.reduce(withApp, apps), error: null }),
      (cause: unknown) => !isGone && setLive({ apps: null, error: cause instanceof Error ? cause.message : String(cause) }),
    );
    return () => {
      isGone = true;
      off();
    };
  }, [host]);
  return live;
}
