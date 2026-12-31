/** An `app_run` call: the app the agent used and what it did in it, to open and see. */
import { use } from "react";

import { useRightPanelStore } from "~/rightPanelStore";
import { useMiniApp } from "../../loop/miniApps";
import { ArtifactThreadContext } from "../loop/ArtifactCard";
import type { LoopToolEntry } from "../loop/loopEntry";
import { ChipDetail, OREN_CHIP_CLASS, PendingOrFailed, stringArg } from "../loop/orenToolParts";
import { AppIcon } from "./AppIcon";

const VERBS = { running: "Using an app", failed: "Couldn't use the app" };

/** `add_drink` as a person would say it. */
export function actionLabel(action: string): string {
  return action ? action.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ").toLowerCase() : "what it can do";
}

export function AppRunRow({ tool }: { readonly tool: LoopToolEntry }) {
  const threadRef = use(ArtifactThreadContext);
  const { app, error } = useMiniApp(stringArg(tool.args, "id"), threadRef?.environmentId ?? null);
  const label = actionLabel(stringArg(tool.args, "action"));
  if (tool.isPartial || tool.isError) {
    return <PendingOrFailed error={tool.output} failed={tool.isError && !tool.isPartial} subject={app ? `${app.name}, ${label}` : label} verbs={VERBS} />;
  }
  // Deleted since, or not read yet.
  if (!app || error) return <p className="py-0.5 text-[12.5px] text-muted-foreground">Used an app: {label}</p>;
  return (
    <div className="py-0.5">
      <button className={OREN_CHIP_CLASS} disabled={!threadRef} onClick={() => threadRef && useRightPanelStore.getState().openApp(threadRef, app)} title={`Open ${app.name}`} type="button">
        <AppIcon color={app.color} icon={app.icon} size={16} />
        <span className="min-w-0 truncate font-medium text-foreground/85">{app.name}</span>
        <ChipDetail>{label}</ChipDetail>
      </button>
    </div>
  );
}
