/** The mini apps as icons, like on a phone: this project's, then those made in others. */
import type { ScopedThreadRef } from "@loop/contracts";
import type { MiniApp } from "@oren/genui/app";

import { useRightPanelStore } from "~/rightPanelStore";
import { type HoverHandlers, useMiniApps, useStartOnHover } from "../../loop/miniApps";
import { folderName } from "../settings/folderLabel";
import { Centered } from "../workbench/Centered";
import { AppIcon } from "./AppIcon";

interface OpensApps {
  readonly onOpen: (app: MiniApp) => void;
  readonly startOnHover: (app: MiniApp) => HoverHandlers;
}

function AppTile({ app, onOpen, startOnHover }: OpensApps & { readonly app: MiniApp }) {
  return (
    <button
      {...startOnHover(app)}
      className="group/tile flex min-w-0 flex-col items-center gap-2 rounded-xl px-1 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
      data-app-tile={app.id}
      onClick={() => onOpen(app)}
      title={app.about}
      type="button"
    >
      <span className="transition-transform duration-200 ease-out group-hover/tile:scale-105 group-active/tile:scale-95 motion-reduce:transition-none">
        <AppIcon color={app.color} icon={app.icon} size={60} />
      </span>
      <span className="flex w-full items-center justify-center gap-1.5 text-[12px] text-foreground/90">
        {app.state === "running" ? <span aria-label="Running" className="size-1.5 shrink-0 rounded-full bg-success" role="img" /> : null}
        <span className="truncate">{app.name}</span>
      </span>
    </button>
  );
}

function AppGroup(props: OpensApps & { readonly title: string; readonly apps: readonly MiniApp[] }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="px-2 font-medium text-[11px] text-muted-foreground">{props.title}</h3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-1">
        {props.apps.map((app) => (
          <AppTile app={app} key={app.id} onOpen={props.onOpen} startOnHover={props.startOnHover} />
        ))}
      </div>
    </section>
  );
}

export function AppsPanel({ project, threadRef }: { readonly project: string | null; readonly threadRef: ScopedThreadRef }) {
  const { apps, error } = useMiniApps(threadRef.environmentId);
  const startOnHover = useStartOnHover(threadRef.environmentId);
  if (error) return <Centered>{`Could not list the apps: ${error}`}</Centered>;
  if (!apps) return null;

  const open = (app: MiniApp) => useRightPanelStore.getState().openApp(threadRef, app);
  const here = apps.filter((app) => app.project === project);
  const elsewhere = apps.filter((app) => app.project !== project);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto bg-background p-4">
      {here.length > 0 ? (
        <AppGroup apps={here} onOpen={open} startOnHover={startOnHover} title={project ? folderName(project) : "No project"} />
      ) : (
        <p className="px-2 py-6 text-center text-muted-foreground text-xs leading-relaxed">
          No apps in this project yet. Ask the agent for one, like “make me an app to track my reading”.
        </p>
      )}
      {elsewhere.length > 0 ? <AppGroup apps={elsewhere} onOpen={open} startOnHover={startOnHover} title="Other projects" /> : null}
    </div>
  );
}
