import {
  type ProjectEntry,
  type ProviderDriverKind,
  type ServerProviderSkill,
  type ServerProviderSlashCommand,
} from "@loop/contracts";
import { ContextKindIcon } from "./ContextChip";
import type { ContextMention } from "./composerContextMentions";
import { memo, useLayoutEffect, useMemo, useRef } from "react";

import { type ComposerSlashCommand, type ComposerTriggerKind } from "../../composer-logic";
import { formatProviderSkillInstallSource } from "~/providerSkillPresentation";
import { cn } from "~/lib/utils";
import {
  Command,
  CommandGroup,
  CommandGroupLabel,
  CommandItem,
  CommandList,
} from "../ui/command";
import { POPUP_LABEL_CLASS } from "../ui/popupLabel";
import { COMPOSER_MENU_CLASS, COMPOSER_MENU_LIST_HEIGHT as LIST_HEIGHT } from "./composerMenuPlacement";
import { PierreEntryIcon } from "./PierreEntryIcon";

/** Shorter by `CommandDetail`, so both fit the room the menu opened in. */
const DESCRIBED_LIST_HEIGHT = "max-h-[calc(min(22rem,var(--composer-menu-max-height,22rem))-3.75rem)]";

export type ComposerCommandItem =
  | {
      id: string;
      type: "path";
      path: string;
      pathKind: ProjectEntry["kind"];
      label: string;
      description: string;
    }
  | {
      id: string;
      type: "slash-command";
      command: ComposerSlashCommand;
      /** Among the last picked: it leads the menu. */
      recent?: boolean;
      label: string;
      description: string;
    }
  | {
      id: string;
      type: "provider-slash-command";
      provider: ProviderDriverKind;
      command: ServerProviderSlashCommand;
      /** Among the last picked: it leads the menu. */
      recent?: boolean;
      label: string;
      description: string;
    }
  | {
      id: string;
      type: "skill";
      provider: ProviderDriverKind;
      skill: ServerProviderSkill;
      label: string;
      description: string;
    }
  | (ContextMention & { type: "context" });

type ComposerCommandGroup = {
  id: string;
  label: string | null;
  items: ComposerCommandItem[];
};

function groupCommandItems(
  items: ComposerCommandItem[],
  triggerKind: ComposerTriggerKind | null,
  groupSlashCommandSections: boolean,
  agentName: string | null,
): ComposerCommandGroup[] {
  if (triggerKind === "skill") {
    return items.length > 0 ? [{ id: "skills", label: "Skills", items }] : [];
  }
  if (triggerKind === "path" || triggerKind === "pull-request") return mentionGroups(items);
  if (triggerKind !== "slash-command" || !groupSlashCommandSections) {
    return [{ id: "default", label: null, items }];
  }
  return slashCommandGroups(items, agentName);
}

/** In the order the rows already have, so the arrow keys go down the list as it reads. */
function slashCommandGroups(items: ComposerCommandItem[], agentName: string | null): ComposerCommandGroup[] {
  const isRecent = (item: ComposerCommandItem) => "recent" in item && item.recent === true;
  const others = items.filter((item) => !isRecent(item));
  return [
    { id: "recent", label: "Recent", items: items.filter(isRecent) },
    { id: "built-in", label: "oren", items: others.filter((item) => item.type === "slash-command") },
    { id: "provider", label: agentName ?? "Agent", items: others.filter((item) => item.type === "provider-slash-command") },
  ].filter((group) => group.items.length > 0);
}

/** `@` and `#`: threads, projects, models and pull requests under their own headings, then files. */
function mentionGroups(items: ComposerCommandItem[]): ComposerCommandGroup[] {
  const groups = new Map<string, ComposerCommandItem[]>();
  for (const item of items) {
    const label = item.type === "context" ? item.group : "Files";
    groups.set(label, [...(groups.get(label) ?? []), item]);
  }
  const labelled = groups.size > 1 || !groups.has("Files");
  return [...groups].map(([label, groupItems]) => ({ id: label, label: labelled ? label : null, items: groupItems }));
}

/** Commands and skills, as opposed to the files, threads and models of `@` and `#`. */
const isCommand = (item: ComposerCommandItem) => item.type !== "path" && item.type !== "context";

/** About what a row shows of a description before it cuts it. */
const ROW_FITS_CHARS = 60;

/** More of the lit row's description than its one line holds. Two lines always, so the menu keeps its size. */
function CommandDetail({ item }: { item: ComposerCommandItem }) {
  return (
    <div className="h-15 shrink-0 border-border/60 border-t bg-foreground/[0.025] px-3 py-2.5" data-command-detail>
      <p className="line-clamp-2 text-pretty text-muted-foreground text-xs leading-5">{item.description}</p>
    </div>
  );
}

const LOADING_TEXT: Partial<Record<ComposerTriggerKind, string>> = {
  skill: "Looking for skills",
  "pull-request": "Loading pull requests",
};

export const ComposerCommandMenu = memo(function ComposerCommandMenu(props: {
  items: ComposerCommandItem[];
  resolvedTheme: "light" | "dark";
  isLoading: boolean;
  triggerKind: ComposerTriggerKind | null;
  /** What was typed after the trigger, marked in the names it matched. */
  query: string;
  agentName: string | null;
  groupSlashCommandSections: boolean;
  emptyStateText: string;
  activeItemId: string | null;
  onHighlightedItemChange: (itemId: string | null) => void;
  onSelect: (item: ComposerCommandItem) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const groups = useMemo(
    () => groupCommandItems(props.items, props.triggerKind, props.groupSlashCommandSections, props.agentName),
    [props.agentName, props.groupSlashCommandSections, props.items, props.triggerKind],
  );
  // Files and threads say all they have in their row, and so do commands when every one is short.
  const describes = props.items.some((item) => isCommand(item) && item.description.length > ROW_FITS_CHARS);
  const activeItem = props.items.find((item) => item.id === props.activeItemId);

  useLayoutEffect(() => {
    if (!props.activeItemId || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(
      `[data-composer-item-id="${CSS.escape(props.activeItemId)}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [props.activeItemId]);

  return (
    <Command
      autoHighlight={false}
      mode="none"
      onItemHighlighted={(highlightedValue) => {
        props.onHighlightedItemChange(
          typeof highlightedValue === "string" ? highlightedValue : null,
        );
      }}
    >
      <div ref={listRef} className={COMPOSER_MENU_CLASS}>
        {props.items.length > 0 ? (
          <CommandList className={cn("p-1!", describes ? DESCRIBED_LIST_HEIGHT : LIST_HEIGHT)}>
            {groups.map((group) => (
              <CommandGroup key={group.id}>
                {group.label ? (
                  <CommandGroupLabel className={POPUP_LABEL_CLASS}>{group.label}</CommandGroupLabel>
                ) : null}
                {group.items.map((item) => (
                  <ComposerCommandMenuItem
                    key={item.id}
                    item={item}
                    query={props.query}
                    resolvedTheme={props.resolvedTheme}
                    isActive={props.activeItemId === item.id}
                    onHighlight={props.onHighlightedItemChange}
                    onSelect={props.onSelect}
                  />
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        ) : (
          <p className="px-3 py-2.5 text-muted-foreground text-xs">
            {props.isLoading
              ? ((props.triggerKind && LOADING_TEXT[props.triggerKind]) ?? "Looking for files")
              : props.emptyStateText}
          </p>
        )}
        {describes && activeItem ? <CommandDetail item={activeItem} /> : null}
      </div>
    </Command>
  );
});

/** The typed letters stand out in the name they matched. */
function MatchedLabel({ label, query }: { label: string; query: string }) {
  const typed = query.trim();
  const start = typed ? label.toLowerCase().indexOf(typed.toLowerCase()) : -1;
  if (start < 0) return label;
  const end = start + typed.length;
  return (
    <>
      {label.slice(0, start)}
      <span className="font-semibold text-primary">{label.slice(start, end)}</span>
      {label.slice(end)}
    </>
  );
}

/** Only where it tells rows apart: a file's type, a thread or a model. Commands have none. */
function ItemIcon({ item, theme }: { item: ComposerCommandItem; theme: "light" | "dark" }) {
  if (item.type === "path") return <PierreEntryIcon pathValue={item.path} kind={item.pathKind} theme={theme} />;
  if (item.type === "context") {
    return <ContextKindIcon kind={item.ref.kind} className="size-4 shrink-0 text-muted-foreground/80" />;
  }
  return null;
}

const ComposerCommandMenuItem = memo(function ComposerCommandMenuItem(props: {
  item: ComposerCommandItem;
  query: string;
  resolvedTheme: "light" | "dark";
  isActive: boolean;
  onHighlight: (itemId: string | null) => void;
  onSelect: (item: ComposerCommandItem) => void;
}) {
  const { item } = props;
  const skillSourceLabel = item.type === "skill" ? formatProviderSkillInstallSource(item.skill) : null;

  return (
    <CommandItem
      value={item.id}
      data-composer-item-id={item.id}
      className={cn(
        "cursor-pointer select-none gap-2 rounded-md py-1 text-[13px]! leading-5 hover:bg-transparent hover:text-inherit data-highlighted:bg-transparent data-highlighted:text-inherit",
        props.isActive && "bg-accent! text-accent-foreground!",
      )}
      onMouseMove={() => {
        if (!props.isActive) props.onHighlight(item.id);
      }}
      onMouseDown={(event) => {
        event.preventDefault();
      }}
      onClick={() => {
        props.onSelect(item);
      }}
    >
      <ItemIcon item={item} theme={props.resolvedTheme} />
      {/* Commands' names share a column, so their descriptions line up. */}
      <span className={isCommand(item) ? "w-[min(13rem,45%)] shrink-0 truncate font-medium" : "shrink-0"}>
        <MatchedLabel label={item.label} query={props.query} />
      </span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground text-xs">{item.description}</span>
      {skillSourceLabel ? (
        <span className="shrink-0 pl-2 text-muted-foreground/80 text-xs">{skillSourceLabel}</span>
      ) : null}
    </CommandItem>
  );
});
