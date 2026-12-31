/**
 * A mini app in the transcript: its icon, name and a window onto it, on its
 * own colour. A save the agent has since improved on is a line, so a thread
 * has one card for an app however often it was changed.
 */
import type { MiniApp } from "@oren/genui/app";
import { use } from "react";

import { useTheme } from "~/hooks/useTheme";
import { cn } from "~/lib/utils";
import { selectThreadRightPanelState, useRightPanelStore } from "~/rightPanelStore";
import { appPictureUrl, missingAppText, useMiniApp, useStartOnHover } from "../../loop/miniApps";
import { ArtifactThreadContext } from "../loop/ArtifactCard";
import { AppIcon, appTint } from "./AppIcon";
import type { SavedApp } from "./appToolCall";

const CARD_CLASS = "my-1.5 h-48 w-full max-w-[520px] rounded-2xl border border-border/70 dark:border-white/8";

/** The app as it was when last saved, rising out of the card's lower edge. */
function AppWindow({ app, environmentId }: { readonly app: MiniApp; readonly environmentId: string | null }) {
  const { resolvedTheme } = useTheme();
  return (
    <span className="absolute top-5 right-5 hidden h-full w-[212px] overflow-hidden rounded-t-xl border border-foreground/10 bg-background shadow-xl transition-transform duration-300 ease-out group-hover/app:-translate-y-1.5 motion-reduce:transition-none @sm:block">
      <img alt="" className="w-full" draggable={false} src={appPictureUrl(app, resolvedTheme, environmentId)} />
    </span>
  );
}

function Action({ app, isOpen }: { readonly app: MiniApp; readonly isOpen: boolean }) {
  if (app.state === "failed") return <span className="text-[12px] text-destructive">Didn't start. See why</span>;
  if (isOpen) return <span className="text-[12px] text-muted-foreground">Open beside the chat</span>;
  return (
    <span className="w-fit rounded-full bg-foreground px-4 py-1 font-semibold text-[12px] text-background transition-opacity group-hover/app:opacity-85">Open</span>
  );
}

/** What an earlier save did, once there is a newer one with a card of its own. */
function EarlierSave({ app, version, onOpen }: { readonly app: MiniApp; readonly version: number; readonly onOpen: () => void }) {
  return (
    <button className="flex items-center gap-1.5 py-0.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground" onClick={onOpen} type="button">
      <AppIcon color={app.color} icon={app.icon} size={16} />
      {version === 1 ? `Made ${app.name}` : `Changed ${app.name}`}
    </button>
  );
}

export function AppCard({ saved }: { readonly saved: SavedApp }) {
  const threadRef = use(ArtifactThreadContext);
  const environmentId = threadRef?.environmentId ?? null;
  const { app, error } = useMiniApp(saved.id, environmentId);
  const startOnHover = useStartOnHover(environmentId);
  const isOpen = useRightPanelStore((state) => {
    const panel = selectThreadRightPanelState(state.byThreadKey, threadRef);
    return panel.isOpen && panel.activeSurfaceId === `app:${saved.id}`;
  });

  if (error) return <p className="py-0.5 text-[12.5px] text-muted-foreground">{missingAppText("This app", error, environmentId)}</p>;
  if (!app) return <div className={cn(CARD_CLASS, "animate-pulse bg-muted/25")} />;

  const open = () => threadRef && useRightPanelStore.getState().openApp(threadRef, app);
  if (saved.version < app.version) return <EarlierSave app={app} onOpen={open} version={saved.version} />;
  return (
    <button
      {...startOnHover(app)}
      className={cn(
        CARD_CLASS,
        "group/app @container relative block cursor-pointer overflow-hidden bg-card text-left shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:cursor-default",
      )}
      data-app-card={app.id}
      disabled={!threadRef}
      onClick={open}
      style={{ backgroundImage: `linear-gradient(115deg, color-mix(in oklab, ${appTint(app.color)} 9%, transparent), color-mix(in oklab, ${appTint(app.color)} 34%, transparent))` }}
      title={`Open ${app.name} beside the chat`}
      type="button"
    >
      <span className="flex h-full flex-col items-start p-5 @sm:pr-[252px]">
        <AppIcon color={app.color} icon={app.icon} size={44} />
        <span className="mt-3 w-full truncate font-semibold text-[15px] text-foreground">{app.name}</span>
        <span className="line-clamp-2 text-[12px] text-muted-foreground leading-snug">{app.about}</span>
        <span className="mt-auto flex">
          <Action app={app} isOpen={isOpen} />
        </span>
      </span>
      <AppWindow app={app} environmentId={environmentId} />
    </button>
  );
}
