/** The notch's ties to oren's own window: each knows what the person has seen in the other. */
import { currentPath, markThreadsSeen, sessionIdAt } from "../lib/unseenThreads";
import { loopNotch } from "./bridge";

/** `onNavigate` is the router history's own subscription (lib/unseenThreads.ts). */
export function connectNotch(onNavigate: (listener: (path: string) => void) => unknown): void {
  const notch = loopNotch();
  if (!notch) return;
  const tell = (path: string) => notch.showing(sessionIdAt(path));
  onNavigate(tell);
  tell(currentPath());
  notch.onSeen(markThreadsSeen);
}
