import { threadSyncLabel, type ThreadSyncPhase } from "../../threadSync";
import { Spinner } from "../ui/spinner";
import { Notice } from "./Notice";
import { READING_COLUMN } from "./TimelineGutter";

export function ThreadSyncStatusPill({ phase }: { readonly phase: ThreadSyncPhase }) {
  return (
    <div className={READING_COLUMN.className}>
      <Notice className="mb-1.5" notice={{ variant: "default", icon: <Spinner />, title: threadSyncLabel(phase) }} />
    </div>
  );
}
