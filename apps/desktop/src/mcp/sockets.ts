/**
 * Where oren's MCP sockets live. Each is named for its process, so a dev build
 * and the installed app can share ~/.oren without one taking the other's — and
 * one a crash or kill left behind says by its name that nobody owns it.
 *
 * On Windows it is a named pipe, which is no file and goes with its process.
 */
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

const SOCKET_NAME = /^mcp-(\d+)\.sock$/;

const WINDOWS_PIPES = "\\\\.\\pipe\\";

function socketDir(orenHome: string): string {
  return join(orenHome, "run");
}

export function mcpSocketPath(orenHome: string, pid: number = process.pid): string {
  if (process.platform === "win32") return `${WINDOWS_PIPES}oren-mcp-${pid}`;
  return join(socketDir(orenHome), `mcp-${pid}.sock`);
}

/** Before listening at `path`: its folder is there, and no socket a crash left, which would make it fail with EADDRINUSE. */
export function clearSocket(path: string): void {
  if (path.startsWith(WINDOWS_PIPES)) return;
  mkdirSync(dirname(path), { recursive: true });
  rmSync(path, { force: true });
}

/** Deletes the sockets whose process is gone. */
export function removeDeadSockets(orenHome: string): void {
  const dir = socketDir(orenHome);
  for (const name of namesIn(dir)) {
    const pid = SOCKET_NAME.exec(name)?.[1];
    if (pid && !isAlive(Number(pid))) rmSync(join(dir, name), { force: true });
  }
}

/** Nothing before oren's first start, when there is no folder yet. */
function namesIn(dir: string): string[] {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: it runs, as somebody else.
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}
