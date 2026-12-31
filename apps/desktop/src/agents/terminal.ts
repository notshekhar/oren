/**
 * Runs an interactive command — an agent's terminal sign-in, such as
 * `claude auth login` — in a terminal window the person can type into.
 *
 * macOS: a `.command` script opened with Terminal. It exports only what
 * differs from a normal login shell (PATH, the agent's own variables), runs
 * the command, says how it went, and deletes itself.
 *
 * Windows: the same as a .cmd script, in a console window of its own.
 */
import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

import type { Launch } from "./launch.js";

const run = promisify(execFile);

/** `value` as one single-quoted shell word. */
export function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** The variables a terminal needs set: PATH, and any the launch adds or changes. */
export function exportedEnv(launch: Launch, base: NodeJS.ProcessEnv = process.env): [string, string][] {
  return Object.entries(launch.env).filter(
    (entry): entry is [string, string] =>
      typeof entry[1] === "string" && /^[A-Za-z_][A-Za-z0-9_]*$/.test(entry[0]) && (entry[0] === "PATH" || base[entry[0]] !== entry[1]),
  );
}

export function terminalScript(launch: Launch, title: string, base: NodeJS.ProcessEnv = process.env): string {
  const exports = exportedEnv(launch, base).map(([key, value]) => `export ${key}=${shellQuote(value)}`);
  return [
    "#!/bin/sh",
    `printf '\\033]0;%s\\007' ${shellQuote(title)}`,
    "clear",
    ...exports,
    'cd "$HOME"',
    [launch.command, ...launch.args].map(shellQuote).join(" "),
    "code=$?",
    "echo",
    'if [ "$code" -eq 0 ]; then echo "Done. You can close this and go back to oren."; else echo "Sign-in exited with code $code."; fi',
    'rm -f "$0"',
    "",
  ].join("\n");
}

/** `value` inside the quotes of a .cmd script, where only % is still special. */
const batchText = (value: string): string => value.replaceAll("%", "%%");

export function windowsTerminalScript(launch: Launch, title: string, base: NodeJS.ProcessEnv = process.env): string {
  return [
    "@echo off",
    // The script is UTF-8, and so are the paths in it.
    "chcp 65001 >nul",
    `title ${batchText(title)}`,
    ...exportedEnv(launch, base).map(([key, value]) => `set "${key}=${batchText(value)}"`),
    'cd /d "%USERPROFILE%"',
    `call ${[launch.command, ...launch.args].map((part) => `"${batchText(part)}"`).join(" ")}`,
    "echo.",
    'if "%errorlevel%"=="0" (echo Done. You can close this and go back to oren.) else (echo Sign-in exited with code %errorlevel%.)',
    // On one line: cmd reads a script as it runs it, and this one is gone after `del`.
    '(del "%~f0" & pause)',
    "",
  ].join("\r\n");
}

/** Writes the script a terminal runs, which removes itself after. Resolves with its path. */
export function writeTerminalScript(launch: Launch, title: string, scratchDir: string): string {
  mkdirSync(scratchDir, { recursive: true });
  const isWindows = process.platform === "win32";
  const script = join(scratchDir, `sign-in-${Date.now()}.${isWindows ? "cmd" : "command"}`);
  writeFileSync(script, (isWindows ? windowsTerminalScript : terminalScript)(launch, title), { mode: 0o700 });
  return script;
}

export async function openInTerminal(launch: Launch, title: string, scratchDir: string): Promise<void> {
  if (process.platform === "win32") {
    // `start` takes its first quoted word for a title; without one it would take the script.
    await run("cmd.exe", ["/d", "/c", "start", "oren", writeTerminalScript(launch, title, scratchDir)], { windowsHide: true });
    return;
  }
  if (process.platform !== "darwin") {
    throw new Error(`Run this in a terminal to sign in: ${[launch.command, ...launch.args].map(shellQuote).join(" ")}`);
  }
  await run("open", ["-a", "Terminal", writeTerminalScript(launch, title, scratchDir)]);
}
