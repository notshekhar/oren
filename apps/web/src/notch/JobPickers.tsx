/** What a new job runs on: a button each for the model, how hard it thinks and the project, and the list of the one that is open. */
import { CheckIcon, ChevronDownIcon, FolderIcon, SearchIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";

import { choicesFor, type Places, type Project } from "./jobs";
import { agentOf, type Choices, levelOf, type Model, search, withLevel, withModel } from "./modelChoice";
import { AgentMark } from "./parts";

/** More models than this are easier found by typing. */
const MOST_UNSEARCHED = 7;

export interface JobPickersProps {
  readonly places: Places;
  /** Null until they are read: an agent asked for the first time takes a moment. */
  readonly models: readonly Model[] | null;
  readonly choices: Choices | null;
  readonly project: Project | undefined;
  readonly onChoices: (choices: Choices) => void;
  readonly onProject: (project: Project) => void;
  /** A list has closed: the keyboard goes back to the message. */
  readonly onClosed: () => void;
  /** At the end of the row. */
  readonly children: ReactNode;
}

type Picker = "model" | "level" | "project";

function Pill({ label, isOpen, onClick, children }: { readonly label: string; readonly isOpen: boolean; readonly onClick: () => void; readonly children: ReactNode }) {
  return (
    <button type="button" className="pill-button" aria-label={label} aria-expanded={isOpen} onClick={onClick}>
      {children}
      <ChevronDownIcon />
    </button>
  );
}

function Option({ isPicked, onPick, children }: { readonly isPicked: boolean; readonly onPick: () => void; readonly children: ReactNode }) {
  const own = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isPicked) own.current?.scrollIntoView({ block: "nearest" });
  }, [isPicked]);
  return (
    <button ref={own} type="button" role="radio" aria-checked={isPicked} className="option" onClick={onPick}>
      {children}
      {isPicked ? <CheckIcon /> : null}
    </button>
  );
}

/** The arrows go through the list, also from the search field above it. */
function onArrows(event: KeyboardEvent<HTMLElement>): void {
  const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
  if (step === 0) return;
  event.preventDefault();
  const options = [...event.currentTarget.querySelectorAll<HTMLElement>(".option")];
  const at = options.indexOf(document.activeElement as HTMLElement);
  options[at < 0 ? (step > 0 ? 0 : options.length - 1) : (at + step + options.length) % options.length]?.focus();
}

function ModelList({ places: { agents }, models, picked, onPick }: { readonly places: Places; readonly models: readonly Model[]; readonly picked: string | undefined; readonly onPick: (model: Model) => void }) {
  const [agentId, setAgentId] = useState(picked ? agentOf(picked) : agents[0]?.id);
  const [query, setQuery] = useState("");
  const isSearching = query.trim() !== "";
  const nameOf = (id: string) => agents.find((agent) => agent.id === id)?.name ?? id;
  const usable = models.filter((model) => agents.some(({ id }) => id === model.agentId));
  const shown = isSearching ? search(usable, query, nameOf) : usable.filter((model) => model.agentId === agentId);
  return (
    <>
      {usable.length > MOST_UNSEARCHED ? (
        <label className="search">
          <SearchIcon />
          <input
            autoFocus
            aria-label="Search models"
            placeholder="Search models"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && isSearching && shown[0]) onPick(shown[0]);
            }}
          />
        </label>
      ) : null}
      {isSearching ? null : (
        // A press leaves the keyboard where it is, in the search field.
        <div className="agents" role="tablist" aria-label="Agent" onMouseDown={(event) => event.preventDefault()}>
          {agents.map(({ id, name }) => (
            <button key={id} type="button" role="tab" aria-selected={id === agentId} onClick={() => setAgentId(id)}><AgentMark agentId={id} />{name}</button>
          ))}
        </div>
      )}
      <div className="options" role="radiogroup" aria-label="Model">
        {shown.map((model) => (
          <Option key={model.id} isPicked={model.id === picked} onPick={() => onPick(model)}>
            {isSearching ? <AgentMark agentId={model.agentId} /> : null}
            <span>{model.name}</span>
            {isSearching ? <small>{nameOf(model.agentId)}</small> : null}
          </Option>
        ))}
        {shown.length ? null : <p className="empty">{isSearching ? "No model is called that." : "It hasn't said which models it has yet."}</p>}
      </div>
    </>
  );
}

export function JobPickers({ places, models, choices, project, onChoices, onProject, onClosed, children }: JobPickersProps) {
  const [open, setOpen] = useState<Picker | null>(null);
  const model = models?.find(({ id }) => id === choices?.model);
  const level = choices && model ? levelOf(choices, model) : undefined;
  const agentId = choices ? agentOf(choices.model) : undefined;
  const close = () => {
    setOpen(null);
    onClosed();
  };
  const toggle = (picker: Picker) => (open === picker ? close() : setOpen(picker));
  const choose = (next: Choices) => {
    onChoices(next);
    close();
  };
  const chooseProject = (next: Project) => {
    onProject(next);
    close();
  };
  return (
    <div
      className="pickers"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || open === null) return;
        // Only the list, not the whole card.
        event.stopPropagation();
        close();
      }}
    >
      <div className="pills">
        {agentId ? <Pill label="Agent and model" isOpen={open === "model"} onClick={() => toggle("model")}><AgentMark agentId={agentId} /><span>{model?.name ?? places.agents.find(({ id }) => id === agentId)?.name}</span></Pill> : null}
        {level ? <Pill label="Thinking" isOpen={open === "level"} onClick={() => toggle("level")}><span>{level.name}</span></Pill> : null}
        {project ? <Pill label="Project" isOpen={open === "project"} onClick={() => toggle("project")}><FolderIcon /><span>{project.name}</span></Pill> : null}
        <i />
        {children}
      </div>
      {open ? (
        <div className="panel" onKeyDown={onArrows}>
          {open === "model" && !models ? <p className="empty">Asking the agents for their models…</p> : null}
          {open === "model" && models ? <ModelList places={places} models={models} picked={choices?.model} onPick={(next) => choose(withModel(choicesFor(places, next.agentId), next))} /> : null}
          {open === "level" && choices && model ? (
            <div className="options" role="radiogroup" aria-label="Thinking">
              {model.levels.map(({ id, name }) => (
                <Option key={id} isPicked={id === level?.id} onPick={() => choose(withLevel(choices, id))}><span>{name}</span></Option>
              ))}
            </div>
          ) : null}
          {open === "project" ? (
            <div className="options" role="radiogroup" aria-label="Project">
              {places.projects.map((one) => (
                <Option key={one.cwd} isPicked={one === project} onPick={() => chooseProject(one)}><FolderIcon /><span>{one.name}</span><small><bdi>{one.cwd}</bdi></small></Option>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
