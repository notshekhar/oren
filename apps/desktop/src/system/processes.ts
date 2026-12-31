/** Processes of this computer: which there are, and ending one with everything it started. */
import { execFile, type ChildProcess } from "node:child_process";

export interface ProcessRow {
  readonly pid: number;
  readonly ppid: number;
  /** Its process group; Windows has none, so there every process leads its own. */
  readonly pgid: number;
  readonly command: string;
}

const TABLE_MAX_BYTES = 32 * 1024 * 1024;
const WINDOWS_TABLE = "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,CommandLine | ConvertTo-Json -Compress";

export function listProcesses(): Promise<readonly ProcessRow[]> {
  if (process.platform === "win32") {
    // In UTF-8, or a path with an accent comes back in the console's own encoding.
    const script = `[Console]::OutputEncoding = [Text.Encoding]::UTF8; ${WINDOWS_TABLE}`;
    return read("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script]).then(parseWindowsProcesses);
  }
  // `-ww`: macOS ps cuts the command at the terminal width otherwise.
  return read("ps", ["-Aww", "-o", "pid=,ppid=,pgid=,command="]).then(parseProcessTable);
}

function read(command: string, args: readonly string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(command, args, { maxBuffer: TABLE_MAX_BYTES, windowsHide: true }, (error, stdout) => (error ? reject(error) : resolve(stdout)));
  });
}

export function parseProcessTable(text: string): ProcessRow[] {
  const rows: ProcessRow[] = [];
  for (const line of text.split("\n")) {
    const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/.exec(line);
    if (match) rows.push({ pid: Number(match[1]), ppid: Number(match[2]), pgid: Number(match[3]), command: match[4]! });
  }
  return rows;
}

export function parseWindowsProcesses(json: string): ProcessRow[] {
  const rows = JSON.parse(json) as { ProcessId: number; ParentProcessId: number; CommandLine: string | null }[];
  return rows.map(({ ProcessId: pid, ParentProcessId: ppid, CommandLine }) => ({ pid, ppid, pgid: pid, command: CommandLine ?? "" }));
}

/** Windows only: `pid` and every process under it. Ending a process there leaves its children running. */
export function endWindowsTree(pid: number): void {
  execFile("taskkill.exe", ["/PID", String(pid), "/T", "/F"], { windowsHide: true }, () => undefined);
}

/** Ends a program oren started. On Windows it may be a script's cmd.exe, whose program would otherwise stay. */
export function endChild(child: ChildProcess): void {
  if (process.platform === "win32" && child.pid !== undefined && child.exitCode === null) endWindowsTree(child.pid);
  else child.kill();
}
