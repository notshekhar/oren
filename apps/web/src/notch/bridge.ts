/** The shell's side of the notch (apps/desktop/src/notch), as this page and Settings see it. */
import type { NotchBridge } from "../../../desktop/src/notch/bridge";
import { desktopBridge } from "../loop/transport/desktopBridge";

export type {
  AskingThread,
  ChangedFile,
  FinishedThread,
  NotchPlace,
  NotchSettings,
  NotchSettingsView,
  NotchState,
  NotchThread,
  Size,
  Summons,
  UncommittedRepo,
  WorkingThread,
} from "../../../desktop/src/notch/protocol";
export type { NotchBridge };

/** Null in a browser tab. */
export function loopNotch(): NotchBridge | null {
  return (desktopBridge()?.notch as NotchBridge | undefined) ?? null;
}

/**
 * Not `loopCall`: that follows the machine oren's window shows. The shell sends
 * a call that names a thread to wherever it runs, and the rest stays here.
 */
export async function call<T>(method: string, params: Readonly<Record<string, unknown>> = {}): Promise<T> {
  const bridge = desktopBridge();
  if (!bridge) throw new Error("oren isn't running");
  return (await bridge.call(method, params, undefined)) as T;
}
