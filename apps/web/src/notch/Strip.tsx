/** The closed notch: who is at work on the left, and how it goes on the right. The Mac's own notch is between them. */
import { CheckIcon } from "lucide-react";

import type { Headline } from "./model";
import { AgentMark } from "./parts";

/** As many as fit beside the notch. */
const MOST_MARKS = 3;

export function Strip({ headline: { tone, text, agents, count }, height }: { readonly headline: Headline; readonly height: number }) {
  return (
    <div className={`strip ${tone}`} style={{ height }}>
      <span className="marks">
        {agents.slice(0, MOST_MARKS).map((agentId) => <AgentMark key={agentId} agentId={agentId} />)}
        {count ? <span className="count"><CheckIcon />{count}</span> : null}
        {agents.length || count ? null : <span className="o" role="img" aria-label="oren" />}
      </span>
      {text ? <span className="says">{text}</span> : null}
    </div>
  );
}
