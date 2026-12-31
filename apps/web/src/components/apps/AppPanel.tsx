/** A mini app in the right panel: its page, its log, and what to do when it doesn't start. */
import type { ScopedThreadRef } from "@loop/contracts";
import type { AppLogLine, MiniApp } from "@oren/genui/app";
import { LayoutGridIcon, RotateCwIcon, ScrollTextIcon } from "lucide-react";
import { use, useEffect, useState } from "react";

import { cn } from "~/lib/utils";
import { type RightPanelSurface, useRightPanelStore } from "~/rightPanelStore";
import { appVersionUrl, type LiveApp, missingAppText, useMiniApp } from "../../loop/miniApps";
import { GenUiSubmitContext } from "../chat/genui/genuiContext";
import { useOpenLink } from "../loop/page/useOpenLink";
import { Button } from "../ui/button";
import { Centered } from "../workbench/Centered";
import { AppFrame } from "./AppFrame";
import { AppIcon, appTint } from "./AppIcon";
import { AppMenu } from "./AppMenu";

type AppSurface = Extract<RightPanelSurface, { kind: "app" }>;

/** A page still waiting for its first answer by now is shown as it is. */
const FIRST_DRAW_MS = 1_000;

/** The app's icon, until its page has something to show. A page that is quick is there before the icon is. */
function Splash({ app, isOver }: { readonly app: MiniApp; readonly isOver: boolean }) {
  return (
    <div
      className={cn("pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-300", isOver && "opacity-0")}
      style={{ background: `radial-gradient(circle at center, color-mix(in oklab, ${appTint(app.color)} 14%, transparent), transparent 60%)` }}
    >
      <div
        className={cn(
          "transition-[opacity,scale] duration-300 ease-out starting:scale-75 starting:opacity-0 motion-reduce:transition-none",
          isOver ? "scale-125 opacity-0" : "delay-75",
        )}
      >
        <AppIcon color={app.color} icon={app.icon} size={72} />
      </div>
    </div>
  );
}

function LivePage({ app, opening, threadRef }: { readonly app: MiniApp; readonly opening: string; readonly threadRef: ScopedThreadRef | null }) {
  const environmentId = threadRef?.environmentId ?? null;
  const [isLoaded, setIsLoaded] = useState(false);
  const [isDrawn, setIsDrawn] = useState(false);
  const [isLate, setIsLate] = useState(false);
  const onLink = useOpenLink(threadRef);

  // Without its server the page has only its empty self to show. Once shown it stays, whatever the server does.
  const isRunning = app.state === "running";
  const [isShown, setIsShown] = useState(false);
  if (!isShown && isRunning && (isDrawn || isLate)) setIsShown(true);
  const canDraw = isLoaded && isRunning;
  useEffect(() => {
    if (!canDraw) return;
    const timer = setTimeout(() => setIsLate(true), FIRST_DRAW_MS);
    return () => clearTimeout(timer);
  }, [canDraw]);

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <div className={cn("absolute inset-0 transition-[opacity,scale] duration-300 ease-out motion-reduce:transition-none", !isShown && "scale-[0.97] opacity-0")}>
        <AppFrame
          appId={app.id}
          environmentId={environmentId}
          onDrawn={() => setIsDrawn(true)}
          onLink={onLink}
          onLoad={() => setIsLoaded(true)}
          title={app.name}
          url={appVersionUrl(app, environmentId, opening)}
        />
      </div>
      <Splash app={app} isOver={isShown} />
    </div>
  );
}

function FailedApp({ app, onRestart }: { readonly app: MiniApp; readonly onRestart: () => void }) {
  const send = use(GenUiSubmitContext);
  const askAgent = () => send?.(`My app ${app.name} (${app.id}) doesn't start. Please fix it, and keep my data. It says:\n\n\`\`\`\n${app.error}\n\`\`\``);
  return (
    <Centered>
      <p className="font-medium text-foreground text-sm">{app.name} didn't start</p>
      <pre className="max-h-48 w-full max-w-md select-text overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-left font-mono text-[11px]">{app.error}</pre>
      <p>Your data is safe.</p>
      <div className="flex gap-2">
        <Button onClick={onRestart} size="sm" variant="outline">
          Restart
        </Button>
        {send ? (
          <Button onClick={askAgent} size="sm">
            Ask the agent to fix it
          </Button>
        ) : null}
      </div>
    </Centered>
  );
}

function AppLog({ readLog }: Pick<LiveApp, "readLog">) {
  const [lines, setLines] = useState<readonly AppLogLine[] | null>(null);
  useEffect(() => {
    void readLog().then(setLines, () => setLines([]));
  }, [readLog]);
  if (lines?.length === 0) return <Centered>Nothing in the log since oren started.</Centered>;
  return (
    <div className="min-h-0 flex-1 select-text overflow-auto p-3 font-mono text-[11px] leading-relaxed">
      {lines?.map(({ at, level, text }, index) => (
        <p className={cn("whitespace-pre-wrap", level === "error" ? "text-destructive" : "text-muted-foreground")} key={`${at}-${index}`}>
          <span className="mr-2 opacity-60">{new Date(at).toLocaleTimeString()}</span>
          {text}
        </p>
      ))}
    </div>
  );
}

/** Keeps the tab's name and icon in step with the app: a change can give it others. */
function useSyncTab(threadRef: ScopedThreadRef | null, surface: AppSurface, app: MiniApp | null) {
  useEffect(() => {
    if (!threadRef || !app) return;
    if (app.name === surface.name && app.icon === surface.icon && app.color === surface.color) return;
    useRightPanelStore.getState().openApp(threadRef, app);
  }, [app, surface, threadRef]);
}

export function AppPanel({ surface, threadRef }: { readonly surface: AppSurface; readonly threadRef: ScopedThreadRef | null }) {
  const environmentId = threadRef?.environmentId ?? null;
  const live = useMiniApp(surface.resourceId, environmentId);
  const { app, error, start, readLog } = live;
  // Every page of this one opening goes on where the one before was.
  const [opening] = useState(() => crypto.randomUUID());
  const [showsLog, setShowsLog] = useState(false);
  const [reloads, setReloads] = useState(0);
  useSyncTab(threadRef, surface, app);

  // The page would start it too, with its first action; this way a failure has somewhere to show.
  const version = app?.version;
  useEffect(() => {
    if (version !== undefined) start();
  }, [version, start]);

  if (error) return <Centered>{missingAppText(surface.name, error, environmentId)}</Centered>;
  if (!app) return <Centered>Opening…</Centered>;
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <div className="surface-subheader justify-end gap-1 px-3" data-surface-subheader>
        <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">{app.about}</span>
        {threadRef ? (
          <Button aria-label="All apps" onClick={() => useRightPanelStore.getState().open(threadRef, "apps")} size="icon-xs" title="All apps" variant="ghost">
            <LayoutGridIcon className="size-3.5" />
          </Button>
        ) : null}
        <Button aria-label="Log" aria-pressed={showsLog} onClick={() => setShowsLog(!showsLog)} size="icon-xs" title="Log" variant={showsLog ? "secondary" : "ghost"}>
          <ScrollTextIcon className="size-3.5" />
        </Button>
        <Button aria-label="Reload" onClick={() => setReloads(reloads + 1)} size="icon-xs" title="Reload" variant="ghost">
          <RotateCwIcon className="size-3.5" />
        </Button>
        <AppMenu
          app={app}
          environmentId={environmentId}
          live={live}
          onDeleted={() => threadRef && useRightPanelStore.getState().closeSurface(threadRef, surface.id)}
        />
      </div>
      {showsLog ? (
        <AppLog readLog={readLog} />
      ) : app.state === "failed" ? (
        <FailedApp app={app} onRestart={start} />
      ) : (
        <LivePage app={app} key={`${app.version}-${reloads}`} opening={opening} threadRef={threadRef} />
      )}
    </div>
  );
}
