/**
 * Dropped, pasted and picked files as paths the thread's agent can open. For
 * an agent on another machine that means copying them there first, with a
 * toast while they travel.
 */
import { baseName } from "~/lib/filePaths";
import { copyFilesToMachine } from "~/loop/machineFiles";
import type { Machine } from "~/loop/machines";
import { stackedThreadToast, toastManager } from "../../ui/toast";

/** Null when they couldn't be copied; the person has been told why. */
export async function pathsForAgent(
  paths: readonly string[],
  machine: Machine | null,
): Promise<readonly string[] | null> {
  if (!machine || paths.length === 0) return paths;
  const what = paths.length === 1 ? baseName(paths[0]!) : `${paths.length} files`;
  try {
    return await whileShowing(`Copying ${what} to ${machine.name}…`, () => copyFilesToMachine(machine.id, paths));
  } catch (error) {
    reportFileProblem(`Couldn't copy ${what} to ${machine.name}`, error);
    return null;
  }
}

/** Runs the work with a toast up that says what is taking a moment. */
export async function whileShowing<T>(title: string, work: () => Promise<T>): Promise<T> {
  const toast = toastManager.add(stackedThreadToast({ type: "loading", title, timeout: 0 }));
  try {
    return await work();
  } finally {
    toastManager.close(toast);
  }
}

/** A toast, not the thread's error line: a new chat has no such line yet. */
export function reportFileProblem(title: string, cause: unknown): void {
  toastManager.add(
    stackedThreadToast({
      type: "error",
      title,
      description: cause instanceof Error ? cause.message : String(cause),
    }),
  );
}
