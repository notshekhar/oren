/**
 * oren's own MCP tools drawn as what they made or touched — a page, an app, an artifact, a
 * thread, a setting, a database, an API request — instead of a tool line with JSON under it. Null for
 * every other tool, which keeps the ordinary row.
 */
import type { EnvironmentId } from "@loop/contracts";
import { memo } from "react";

import { API_COLLECTIONS_TOOL, ApiCollectionsToolRow } from "./ApiCollectionsToolRow";
import { AppRunRow } from "../apps/AppRunRow";
import { APP_RUN_TOOL, APP_SAVE_TOOL } from "../apps/appToolCall";
import { AppToolRow } from "../apps/AppToolRow";
import { ArtifactCard, ArtifactPendingCard } from "./ArtifactCard";
import { ArtifactChipsRow } from "./ArtifactChips";
import { PendingOrFailed } from "./orenToolParts";
import { artifactToolCard, isArtifactLookupTool, isArtifactTool, pendingArtifactOf } from "./artifactToolCard";
import { DatabaseToolRow, isDatabaseTool } from "./DatabaseToolRow";
import type { LoopToolEntry } from "./loopEntry";
import { HTML_RENDER_TOOL } from "./page/pageCall";
import { PageToolRow } from "./page/PageToolRow";
import { isSettingsTool, SettingsToolRow } from "./SettingsToolRow";
import { isSubthreadTool } from "./subthreadTools";
import { SubthreadToolRow } from "./SubthreadToolRow";

/** Whether oren draws this call itself. */
export function isOrenSurfaceTool(toolName: string): boolean {
  return (
    isArtifactTool(toolName) ||
    isArtifactLookupTool(toolName) ||
    isSubthreadTool(toolName) ||
    isSettingsTool(toolName) ||
    isDatabaseTool(toolName) ||
    toolName === API_COLLECTIONS_TOOL ||
    toolName === HTML_RENDER_TOOL ||
    toolName === APP_SAVE_TOOL ||
    toolName === APP_RUN_TOOL
  );
}

const WRITE_VERBS = { running: "Writing artifact", failed: "Couldn't save the artifact" };

function ArtifactWriteRow({ tool }: { readonly tool: LoopToolEntry }) {
  if (tool.isError && !tool.isPartial) {
    return <PendingOrFailed error={tool.output} failed subject={pendingArtifactOf(tool).title} verbs={WRITE_VERBS} />;
  }
  const card = artifactToolCard(tool);
  if (card) return <ArtifactCard card={card} />;
  return <ArtifactPendingCard {...pendingArtifactOf(tool)} />;
}

export const OrenToolRow = memo(function OrenToolRow({
  tool,
  environmentId,
}: {
  readonly tool: LoopToolEntry;
  readonly environmentId: EnvironmentId | undefined;
}) {
  if (isSubthreadTool(tool.name)) return <SubthreadToolRow environmentId={environmentId} tool={tool} />;
  if (isArtifactLookupTool(tool.name)) return <ArtifactChipsRow tool={tool} />;
  if (isSettingsTool(tool.name)) return <SettingsToolRow tool={tool} />;
  if (isDatabaseTool(tool.name)) return <DatabaseToolRow tool={tool} />;
  if (tool.name === API_COLLECTIONS_TOOL) return <ApiCollectionsToolRow tool={tool} />;
  if (tool.name === HTML_RENDER_TOOL) return <PageToolRow environmentId={environmentId} tool={tool} />;
  if (tool.name === APP_SAVE_TOOL) return <AppToolRow tool={tool} />;
  if (tool.name === APP_RUN_TOOL) return <AppRunRow tool={tool} />;
  return <ArtifactWriteRow tool={tool} />;
});
