/** Who gets the file that is being dragged over the notch. */
import { PlusIcon } from "lucide-react";
import { type DragEvent, type ReactNode, useState } from "react";

import { pathForFile } from "../lib/filePaths";
import type { NotchState, NotchThread } from "./bridge";
import { AgentMark } from "./parts";

const MOST_THREADS = 3;

/** Each thread once, the busiest first. */
function candidates({ asking, working, finished }: NotchState): NotchThread[] {
  const byId = new Map<string, NotchThread>();
  for (const thread of [...working, ...asking, ...finished]) if (!byId.has(thread.id)) byId.set(thread.id, thread);
  return [...byId.values()].slice(0, MOST_THREADS);
}

function Target({ onFiles, children }: { readonly onFiles: (event: DragEvent) => void; readonly children: ReactNode }) {
  const [isOver, setOver] = useState(false);
  return (
    <div className={isOver ? "target over" : "target"} onDragEnter={() => setOver(true)} onDragLeave={() => setOver(false)} onDrop={onFiles}>
      {children}
    </div>
  );
}

export function DropCard({ state, onDrop }: { readonly state: NotchState; readonly onDrop: (files: readonly string[], sendTo: string | null) => void }) {
  const take = (sendTo: string | null) => (event: DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    onDrop([...event.dataTransfer.files].flatMap((file) => pathForFile(file) ?? []), sendTo);
  };
  return (
    <section className="card" onDrop={take(null)}>
      <p className="empty">Who should get this?</p>
      <div className="targets">
        {candidates(state).map((thread) => <Target key={thread.id} onFiles={take(thread.id)}><AgentMark agentId={thread.agentId} className="large" /><span>{thread.title}</span></Target>)}
        <Target onFiles={take(null)}><PlusIcon /><span>New job</span></Target>
      </div>
    </section>
  );
}
