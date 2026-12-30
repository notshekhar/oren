import { useSyncExternalStore } from "react";

import { providerPresentation, type LoopProviderPresentation } from "./index.ts";
import { agentPresentations, onAgentPresentationsChange } from "./presentation.ts";

/** An agent's name and mark, drawn again once oren core reports the agents added from the registry. */
export function useAgentPresentation(agentId: string): LoopProviderPresentation {
  useSyncExternalStore(onAgentPresentationsChange, agentPresentations, agentPresentations);
  return providerPresentation(agentId);
}
