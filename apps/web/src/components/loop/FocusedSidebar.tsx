/**
 * One project, the whole panel.
 *
 * The other two styles are lists of everything: `threads` groups every thread
 * under its project, `projects` lists the folders and opens one at a time.
 * This one gives the panel to the project you are in: its name and what you
 * can start on top (ProjectHeader), then its threads by the day you last wrote
 * in them (threadList/).
 *
 * What that costs is that a thread waiting on you in another project is out of
 * sight, so those are counted beside the project's name; the machine picker
 * counts what waits on other machines.
 */
import { useParams } from "@tanstack/react-router";
import { scopeProjectRef } from "@loop/runtime/environment";
import type { EnvironmentThreadShell } from "@loop/runtime/state/models";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useComposerDraftStore } from "../../composerDraftStore";
import { isDesktopShell } from "../../env";
import { useNewThreadHandler } from "../../hooks/useHandleNewThread";
import { usePrimaryEnvironmentId } from "../../state/environments";
import { ComputerPicker } from "../sidebar/ComputerPicker";
import { SidebarChromeFooter, SidebarChromeHeader } from "../sidebar/SidebarChrome";
import { useScopedSidebarEntities } from "../sidebar/useComputerScope";
import { SidebarContent, SidebarGroup, SidebarGroupContent } from "../ui/sidebar";
import { ProjectHeader } from "./ProjectHeader";
import { orderProjectsForSidebar, pickSidebarProject, resolveActiveProjectId } from "./ProjectSidebar.logic";
import { buildSidebarThreadSections, threadsNeedingYou, type SidebarThreadRow } from "./sidebarThreads.logic";
import { OtherProjectAsks } from "./threadList/OtherProjectAsks";
import { ThreadList } from "./threadList/ThreadList";
import { useSidebarThreadOptions } from "./useSidebarThreadOptions";
import { useThreadRowActions } from "./useThreadRowActions";

type ScopedProject = ReturnType<typeof useScopedSidebarEntities>["projects"][number];

/** The project the panel is on, and the thread open in it. */
function useSidebarProject(projects: readonly ScopedProject[], threads: readonly EnvironmentThreadShell[]) {
  const params = useParams({ strict: false }) as {
    environmentId?: string;
    threadId?: string;
    draftId?: string;
  };
  const draftProjectId = useComposerDraftStore((store) =>
    params.draftId ? (store.draftThreadsByThreadKey[params.draftId]?.projectId ?? null) : null,
  );
  const draftEnvironmentId = useComposerDraftStore((store) =>
    params.draftId ? (store.draftThreadsByThreadKey[params.draftId]?.environmentId ?? null) : null,
  );
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  // Which machine the route is on: a thread names it, a draft carries it.
  const routeEnvironmentId = params.environmentId ?? draftEnvironmentId ?? null;
  const routeProjectId = useMemo(
    () =>
      resolveActiveProjectId({
        routeEnvironmentId: params.environmentId ?? null,
        routeThreadId: params.threadId ?? null,
        routeDraftProjectId: draftProjectId,
        threads,
      }),
    [draftProjectId, params.environmentId, params.threadId, threads],
  );

  // The last project the route named, remembered. Routes that name no project
  // at all (the root, settings) would otherwise drop the panel back to the
  // first project alphabetically — which reads as the sidebar forgetting where
  // you were the moment you close a thread.
  const [lastProject, setLastProject] = useState<{
    readonly projectId: string;
    readonly environmentId: string | null;
  } | null>(null);
  useEffect(() => {
    if (routeProjectId) setLastProject({ projectId: routeProjectId, environmentId: routeEnvironmentId });
  }, [routeEnvironmentId, routeProjectId]);

  const orderedProjects = useMemo(
    () => orderProjectsForSidebar(projects, primaryEnvironmentId),
    [primaryEnvironmentId, projects],
  );
  const currentProject = pickSidebarProject(orderedProjects, {
    projectId: routeProjectId ?? lastProject?.projectId ?? null,
    environmentId: routeProjectId ? routeEnvironmentId : (lastProject?.environmentId ?? null),
    primaryEnvironmentId,
  });
  return { currentProject, activeThreadId: params.threadId ?? null };
}

export default function FocusedSidebar() {
  // The chosen computer's projects and threads (ComputerPicker).
  const { projects, threads } = useScopedSidebarEntities();
  const { currentProject, activeThreadId } = useSidebarProject(projects, threads);
  const options = useSidebarThreadOptions(threads);
  const actions = useThreadRowActions();
  const startNewThread = useNewThreadHandler();
  const onNewThread = useCallback(() => {
    if (currentProject) void startNewThread(scopeProjectRef(currentProject.environmentId, currentProject.id));
  }, [currentProject, startNewThread]);

  const asksElsewhere = useMemo(
    () => threadsNeedingYou(threads, options).filter((row) => row.projectId !== currentProject?.id),
    [currentProject?.id, options, threads],
  );
  const running = useMemo(() => buildSidebarThreadSections(threads, options).working.length, [options, threads]);
  const projectTitle = (row: SidebarThreadRow) => projects.find(({ id }) => id === row.projectId)?.title ?? "";

  return (
    <>
      <SidebarChromeHeader isDesktopShell={isDesktopShell} />
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent className="flex flex-col gap-1">
            <ComputerPicker folder={currentProject?.workspaceRoot ?? null} />
            <ProjectHeader
              asks={<OtherProjectAsks projectTitle={projectTitle} rows={asksElsewhere} />}
              onNewThread={onNewThread}
              project={currentProject}
              running={running}
            />
            {currentProject ? (
              <ThreadList
                actions={actions}
                activeThreadId={activeThreadId}
                key={`${currentProject.environmentId}:${currentProject.id}`}
                options={options}
                project={currentProject}
                threads={threads}
              />
            ) : null}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarChromeFooter />
    </>
  );
}
