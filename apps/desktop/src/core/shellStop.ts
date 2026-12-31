/**
 * Stopping an agent's background shell from oren.
 *
 * ACP gives oren no handle on these: Claude's adapter only offers its stop to
 * clients that claim JetBrains AIR, which strips raw tool input and output.
 * But the process is findable. Measured 2026-12-20 on Claude Code 2.x: a
 * background Bash runs as `/bin/zsh -c source <snapshot> … && eval '<command>'
 * < /dev/null && pwd -P >| …`, a child of the `claude` binary, which is a
 * child of the adapter oren spawned — and it leads its own process group
 * (pgid = its pid), so the group signal takes the command's children with it.
 *
 * So a stop is: walk the process table down from the adapter's pid, find the
 * shell whose command line carries this command, and SIGTERM its group.
 * Never a name match across the machine — only descendants of oren's adapter.
 *
 * opencode (2.6.5, measured 2026-12-21) names the shell's PID itself; its
 * `/bin/zsh -c <command>` also leads its own group under the adapter, so
 * that PID is taken directly — still only if it is the adapter's descendant.
 */
import { endWindowsTree, listProcesses, type ProcessRow } from "../system/processes";

/** The process table; a seam so a test can hand in its own. */
export type ListProcesses = () => Promise<readonly ProcessRow[]>;
/** Sends SIGTERM to the shell; a seam so a test does not signal anything real. */
export type TerminateShell = (shell: ProcessRow) => void;

export type StopOutcome = "stopped" | "not-found";

export async function stopBackgroundShell(input: {
    readonly adapterPid: number;
    readonly command: string;
    /** The shell's own PID, when the agent named it (opencode). */
    readonly pid?: number;
    readonly listProcesses?: ListProcesses;
    readonly terminate?: TerminateShell;
}): Promise<StopOutcome> {
    const rows = await (input.listProcesses ?? listProcesses)();
    const target =
        input.pid === undefined
            ? findShellProcess(rows, input.adapterPid, input.command)
            : (descendantsOf(rows, input.adapterPid).find((row) => row.pid === input.pid) ?? null);
    if (!target) return "not-found";
    (input.terminate ?? terminateShell)(target);
    return "stopped";
}

/**
 * The outermost descendant of `rootPid` running `command`.
 *
 * Claude quotes the command for `eval` ('…' with each ' as '\''), which is
 * the exact match. A multi-line command may not survive `ps` intact, so the
 * first line is the fallback — still only among the adapter's descendants.
 */
export function findShellProcess(rows: readonly ProcessRow[], rootPid: number, command: string): ProcessRow | null {
    const descendants = descendantsOf(rows, rootPid);
    const exact = `eval ${quoteForEval(command)}`;
    const firstLine = command.split("\n").find((line) => line.trim() !== "")?.trim() ?? "";
    return (
        pickOutermost(descendants.filter((row) => row.command.includes(exact))) ??
        (firstLine.length >= 4 ? pickOutermost(descendants.filter((row) => row.command.includes(firstLine))) : null)
    );
}

function descendantsOf(rows: readonly ProcessRow[], rootPid: number): ProcessRow[] {
    const children = new Map<number, ProcessRow[]>();
    for (const row of rows) children.set(row.ppid, [...(children.get(row.ppid) ?? []), row]);
    const found: ProcessRow[] = [];
    const queue = [...(children.get(rootPid) ?? [])];
    while (queue.length > 0) {
        const row = queue.shift()!;
        found.push(row);
        queue.push(...(children.get(row.pid) ?? []));
    }
    return found;
}

/** The one whose parent is not also a match: the shell, not its `sleep`. */
function pickOutermost(candidates: readonly ProcessRow[]): ProcessRow | null {
    const pids = new Set(candidates.map((row) => row.pid));
    return candidates.find((row) => !pids.has(row.ppid)) ?? null;
}

export function quoteForEval(command: string): string {
    return `'${command.replaceAll("'", "'\\''")}'`;
}

/**
 * The whole group when the shell leads one (Claude's do), so `npm run dev`'s
 * own children go too; otherwise just the shell, never a group it merely
 * shares with the adapter. Windows has no groups; there it is the process tree.
 */
function terminateShell(shell: ProcessRow): void {
    if (process.platform === "win32") endWindowsTree(shell.pid);
    else process.kill(shell.pgid === shell.pid ? -shell.pgid : shell.pid, "SIGTERM");
}
