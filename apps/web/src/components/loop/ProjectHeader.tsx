/** What stands over the one-project sidebar's threads: the project, and what you can start from here. */
import { ChevronsUpDownIcon, FolderPlusIcon, LayersIcon, PlusIcon, SearchIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { openCommandPalette } from "../../commandPaletteBus";
import { cn } from "../../lib/utils";
import { ZedFolder } from "../icons/zed";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "../ui/sidebar";
import { ProjectHeaderMenu } from "./ProjectHeaderMenu";
import { ProjectTitleEditor } from "./ProjectRowMenu";
import { useProjectActions, type ProjectActionTarget } from "./useProjectActions";

/**
 * The command palette rather than a select: it searches, it shows each
 * project's favicon, and it is the same list the threads sidebar opens — so
 * switching projects is one control wherever you meet it.
 */
function ProjectSwitcher({ title }: { title: string }) {
  return (
    <button
      aria-label="Switch project"
      className={cn(
        "flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left",
        "outline-hidden ring-ring hover:bg-sidebar-row-hover focus-visible:ring-2",
      )}
      onClick={() => openCommandPalette({ open: "switch-project" })}
      type="button"
    >
      <ZedFolder aria-hidden className="size-3.5 shrink-0 opacity-70" />
      <span className="min-w-0 flex-1 truncate font-medium text-[13px]">{title}</span>
      <ChevronsUpDownIcon aria-hidden className="size-3.5 shrink-0 text-sidebar-muted-foreground/80" />
    </button>
  );
}

function ProjectRow({
  project,
  asks,
  onNewThread,
}: {
  project: ProjectActionTarget | null;
  asks: ReactNode;
  onNewThread: () => void;
}) {
  const { renameProject, removeProject, copyProjectPath, openProjectContextMenu } = useProjectActions();
  const [renaming, setRenaming] = useState(false);
  return (
    <div
      className="flex min-w-0 items-center gap-1"
      onContextMenu={(event) => {
        if (!project) return;
        event.preventDefault();
        event.stopPropagation();
        openProjectContextMenu(
          project,
          { x: event.clientX, y: event.clientY },
          { onNewThread, onStartRename: () => setRenaming(true) },
        );
      }}
    >
      {renaming && project ? (
        <ProjectTitleEditor
          onCancel={() => setRenaming(false)}
          onCommit={(title) => {
            setRenaming(false);
            void renameProject(project, title);
          }}
          title={project.title}
        />
      ) : (
        <ProjectSwitcher title={project?.title ?? "No projects yet"} />
      )}
      {asks}
      {project && !renaming ? (
        <ProjectHeaderMenu
          onCopyPath={copyProjectPath}
          onRemove={(target) => void removeProject(target)}
          onStartRename={() => setRenaming(true)}
          project={project}
        />
      ) : null}
    </div>
  );
}

export function ProjectHeader({
  project,
  asks,
  running,
  onNewThread,
}: {
  /** Null before there is any project. */
  project: ProjectActionTarget | null;
  /** What waits on the person in other projects, on this one's row. */
  asks: ReactNode;
  /** Threads working now, in every project of the machine. */
  running: number;
  onNewThread: () => void;
}) {
  return (
    <>
      <ProjectRow asks={asks} onNewThread={onNewThread} project={project} />
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton disabled={!project} onClick={onNewThread}>
            <PlusIcon />
            <span>New thread</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
        <SidebarMenuItem>
          <SidebarMenuButton onClick={() => openCommandPalette({ open: "add-project" })}>
            <FolderPlusIcon />
            <span>Add project</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
        {/* Search lives on the rail from md up; the phone sheet has no rail. */}
        <SidebarMenuItem className="md:hidden">
          <SidebarMenuButton onClick={() => openCommandPalette()}>
            <SearchIcon />
            <span>Search</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
        <SidebarMenuItem>
          {/* The escape hatch. This style's one real risk is forgetting that
              the other projects exist. */}
          <SidebarMenuButton onClick={() => openCommandPalette()}>
            <LayersIcon />
            <span>All activity</span>
            {running > 0 ? (
              <span className="ml-auto text-[10px] text-sidebar-muted-foreground/80 tabular-nums">{running} running</span>
            ) : null}
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </>
  );
}
