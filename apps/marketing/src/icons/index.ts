/** Line icons, and the marks of the agents oren runs. */
import { html } from "../html";
import agents from "./agents.json";
import lucide from "./lucide.json";

export type AgentId = keyof typeof agents;
export type IconName = keyof typeof lucide;

interface Mark {
  readonly name: string;
  readonly viewBox: string;
  readonly body: string;
}

export const agentName = (id: AgentId): string => agents[id].name;

const draw = (mark: Mark, className: string): string =>
  html`<svg class="${className}" viewBox="${mark.viewBox}" aria-hidden="true">${mark.body}</svg>`;

export const agentMark = (id: AgentId, className = "i"): string => draw(agents[id], className);

export const icon = (name: IconName, className = "i"): string =>
  html`<svg class="${className} line" viewBox="0 0 24 24" aria-hidden="true">${lucide[name]}</svg>`;
