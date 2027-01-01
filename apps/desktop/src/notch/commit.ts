/** Commits what a thread's turn changed, and nothing else that is in the folder. */
import { randomUUID } from "node:crypto";

import type { ThreadRow } from "./threads.js";

export interface CommitDeps {
  readonly thread: (sessionId: string) => Promise<unknown>;
  /** The workspace host, which runs git (hostClient.ts). */
  readonly host: { call(method: string, params: unknown): Promise<unknown> };
}

interface Answer {
  readonly ok: boolean;
  readonly error?: string;
  readonly value?: { readonly commit: { readonly status: string } };
}

export async function commitFiles({ thread, host }: CommitDeps, sessionId: string, filePaths: readonly string[], commitMessage: string): Promise<void> {
  const row = (await thread(sessionId)) as ThreadRow | null;
  if (!row) throw new Error("That thread is gone.");
  const answer = (await host.call("git.runStackedAction", {
    actionId: randomUUID(),
    cwd: row.worktreePath ?? row.cwd,
    action: "commit",
    commitMessage,
    filePaths,
    onlyFilePaths: true,
  })) as Answer;
  if (!answer.ok) throw new Error(answer.error ?? "The commit failed.");
  if (answer.value?.commit.status !== "created") throw new Error("These files are committed already.");
}
