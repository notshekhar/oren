/** Commits the files it is given, and nothing else that is in the folder. */
import { randomUUID } from "node:crypto";

import type { ThreadRow } from "./threads.js";

/** The workspace host, which runs git (hostClient.ts). */
export interface GitHost {
  call(method: string, params: unknown): Promise<unknown>;
}

export interface CommitDeps {
  readonly thread: (sessionId: string) => Promise<unknown>;
  readonly host: GitHost;
}

interface Answer {
  readonly ok: boolean;
  readonly error?: string;
  readonly value?: { readonly commit: { readonly status: string } };
}

/** What a thread's turn changed, in the folder it works in. */
export async function commitFiles({ thread, host }: CommitDeps, sessionId: string, filePaths: readonly string[], commitMessage: string): Promise<void> {
  const row = (await thread(sessionId)) as ThreadRow | null;
  if (!row) throw new Error("That thread is gone.");
  await commitIn(host, row.worktreePath ?? row.cwd, filePaths, commitMessage);
}

export async function commitIn(host: GitHost, cwd: string, filePaths: readonly string[], commitMessage: string): Promise<void> {
  const answer = (await host.call("git.runStackedAction", {
    actionId: randomUUID(),
    cwd,
    action: "commit",
    commitMessage,
    filePaths,
    onlyFilePaths: true,
  })) as Answer;
  if (!answer.ok) throw new Error(answer.error ?? "The commit failed.");
  if (answer.value?.commit.status !== "created") throw new Error("These files are committed already.");
}
