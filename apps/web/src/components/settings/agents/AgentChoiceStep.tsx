/** First step of "Add agent": a tile for each known agent, then the ACP registry's others and a way in for any program. */
import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { CheckIcon, ExternalLinkIcon, SearchIcon, TerminalIcon } from "lucide-react";
import { useState } from "react";

import type { RegistryAgentRow } from "../../../loop/agents";
import { Button } from "../../ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "../../ui/input-group";
import { RadioGroup } from "../../ui/radio-group";
import { Spinner } from "../../ui/spinner";
import { type AgentChoice, type AgentTile, moreAgents } from "./addableAgents";
import { AgentMark } from "./AgentMark";

function Tile({ tile }: { tile: AgentTile }) {
  const { agent } = tile.choice;
  return (
    <RadioPrimitive.Root
      className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg bg-card px-2.5 py-2 text-left outline-none ring-1 ring-black/5 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring data-checked:bg-primary/8 data-checked:ring-2 data-checked:ring-primary data-checked:ring-inset dark:bg-white/3 dark:ring-white/5 dark:data-checked:bg-primary/15 dark:data-checked:ring-primary"
      data-agent-tile={tile.key}
      value={tile.key}
    >
      <AgentMark className="size-7 rounded-md" icon={agent.icon} id={agent.id} name={agent.name} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{agent.name}</span>
      {tile.status ? <span className="shrink-0 text-xs text-muted-foreground">{tile.status}</span> : null}
      <RadioPrimitive.Indicator aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
        <CheckIcon className="size-3.5" />
      </RadioPrimitive.Indicator>
    </RadioPrimitive.Root>
  );
}

function RegistryRow({ agent, onChoose }: { agent: RegistryAgentRow; onChoose: () => void }) {
  const link = agent.website ?? agent.repository;
  return (
    <div className="flex items-center gap-3 py-2" data-registry-agent={agent.registryId}>
      <AgentMark className="size-7 rounded-md" icon={agent.icon} id={agent.id} name={agent.name} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-foreground">{agent.name}</div>
        {agent.description ? <p className="truncate text-xs text-muted-foreground">{agent.description}</p> : null}
      </div>
      {link ? (
        <Button aria-label={`About ${agent.name}`} render={<a href={link} rel="noreferrer" target="_blank" />} size="icon-sm" variant="ghost">
          <ExternalLinkIcon className="size-3.5" />
        </Button>
      ) : null}
      <Button aria-label={`Choose ${agent.name}`} onClick={onChoose} size="sm" variant="outline">
        Choose
      </Button>
    </div>
  );
}

function MoreAgents({ registry, error, onRetry, onChoose }: Pick<StepProps, "registry" | "error" | "onRetry" | "onChoose">) {
  const [query, setQuery] = useState("");
  const shown = moreAgents(registry ?? [], query);
  return (
    <section className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-foreground">More agents</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">From the ACP registry, an open list of coding agents.</p>
        </div>
        <Button onClick={() => onChoose({ kind: "command" })} size="sm" variant="outline">
          <TerminalIcon className="size-3.5" />
          Run a command
        </Button>
      </div>
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          aria-label="Search the ACP registry"
          onChange={(event) => setQuery(event.currentTarget.value)}
          onKeyDown={(event) => {
            // The results follow the typing; Enter would go on with the tile above.
            if (event.key === "Enter") event.preventDefault();
            // Escape empties the search first; only then does it close the window.
            if (event.key !== "Escape" || !query) return;
            event.stopPropagation();
            setQuery("");
          }}
          placeholder="Search agents…"
          size="sm"
          value={query}
        />
      </InputGroup>
      {error ? (
        <div className="flex items-center justify-between gap-3 text-[13px] text-destructive" role="alert">
          <span className="min-w-0">Couldn't read the ACP registry: {error}</span>
          <Button onClick={onRetry} size="xs" variant="outline">
            Try again
          </Button>
        </div>
      ) : null}
      {registry === null && !error ? (
        <div className="flex min-h-24 items-center justify-center gap-2 text-sm text-muted-foreground">
          <Spinner className="size-3.5" /> Loading agents…
        </div>
      ) : null}
      {registry !== null && shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{query ? `No agent matches "${query}".` : "No other agents run on this computer."}</p>
      ) : null}
      <div>
        {shown.map((agent) => (
          <RegistryRow agent={agent} key={agent.registryId} onChoose={() => onChoose({ kind: "registry", agent })} />
        ))}
      </div>
    </section>
  );
}

interface StepProps {
  readonly tiles: readonly AgentTile[];
  readonly selected: string | undefined;
  readonly onSelect: (key: string) => void;
  /** Null while it loads. */
  readonly registry: readonly RegistryAgentRow[] | null;
  readonly error: string | null;
  readonly onRetry: () => void;
  readonly onChoose: (choice: AgentChoice) => void;
}

export function AgentChoiceStep({ tiles, selected, onSelect, ...more }: StepProps) {
  return (
    <div className="space-y-6">
      <RadioGroup
        aria-label="Agent"
        className="grid grid-cols-1 gap-2 p-px sm:grid-cols-2"
        onValueChange={(value) => onSelect(String(value))}
        value={selected ?? null}
      >
        {tiles.map((tile) => (
          <Tile key={tile.key} tile={tile} />
        ))}
      </RadioGroup>
      <MoreAgents {...more} />
    </div>
  );
}
