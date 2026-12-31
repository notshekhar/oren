/**
 * Antigravity's plan limits. Its adapter reports none over ACP, but the same
 * program prints them: `antigravity usage --json` (1.5.22 and later).
 *
 * The command reads the normal sign-in and ignores `GEMINI_HOME`, which is
 * where an account keeps its own, so an account is read from a private
 * temporary home holding a copy of its token (after t3code).
 */
import { execFile } from "node:child_process";
import { access, chmod, copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import type { QuotaMeter, QuotaPool } from "@agentclientprotocol/sdk/unstable";

import type { Launch } from "./launch.js";

const run = promisify(execFile);

/** The command takes about nine seconds (measured 2026-12-28); t3code allows the same thirty. */
const READ_TIMEOUT_MS = 30_000;

const TOKEN = "antigravity-oauth-token";
/** The token of Google's shared sign-in; it is the active one only while its marker file exists. */
const UNIFIED_TOKEN = `${TOKEN}-unified`;
const UNIFIED_MARKER = `${UNIFIED_TOKEN}-session`;

const WINDOWS: Readonly<Record<string, { readonly label: string; readonly window: string }>> = {
  "5h": { label: "5-hour limit", window: "PT5H" },
  weekly: { label: "Weekly limit", window: "P7D" },
};

interface UsageBucket {
  readonly id?: string;
  readonly name?: string;
  readonly window?: string;
  readonly remaining_fraction?: number;
  readonly reset_time?: string;
}

interface UsageOutput {
  readonly status?: string;
  readonly command?: { readonly data?: { readonly groups?: readonly { readonly name?: string; readonly buckets?: readonly UsageBucket[] }[] } };
}

/** The limits `usage --json` printed; throws when it did not answer, so the last reading is kept. */
export function parseAntigravityUsage(stdout: string): QuotaPool[] {
  const output = JSON.parse(stdout) as UsageOutput;
  const groups = output.command?.data?.groups;
  if (output.status !== "SUCCESS" || !groups) throw new Error("Antigravity gave no plan usage");
  const meters = groups.flatMap((group) => (group.buckets ?? []).flatMap((bucket) => meterOf(bucket, group.name)));
  return meters.length > 0 ? [{ poolId: "plan", label: "Plan", meters }] : [];
}

function meterOf(bucket: UsageBucket, group: string | undefined): QuotaMeter[] {
  const left = bucket.remaining_fraction;
  if (!bucket.id || typeof left !== "number" || !Number.isFinite(left)) return [];
  const known = WINDOWS[bucket.window ?? ""];
  const label = known?.label ?? bucket.name ?? bucket.id;
  // Its own models need no name; others sold through the plan (Claude and GPT) are metered apart.
  const family = group && !/^gemini models$/i.test(group) ? `${group.replace(/ models$/i, "")} · ` : "";
  // A window nobody has used yet "resets" at the Unix epoch: it has not started.
  const resets = Date.parse(bucket.reset_time ?? "");
  return [
    {
      meterId: bucket.id,
      label: `${family}${label}`,
      usedPercent: Math.min(100, Math.max(0, (1 - left) * 100)),
      ...(known ? { window: known.window } : {}),
      ...(resets > 0 ? { resetsAt: new Date(resets).toISOString() } : {}),
    },
  ];
}

const exists = (path: string) => access(path).then(() => true, () => false);

/** The token file the sign-in in `profile` uses, if it keeps one. */
async function activeToken(profile: string): Promise<string | undefined> {
  if ((await exists(join(profile, UNIFIED_MARKER))) && (await exists(join(profile, UNIFIED_TOKEN)))) return UNIFIED_TOKEN;
  return (await exists(join(profile, TOKEN))) ? TOKEN : undefined;
}

/** Runs `read` with a home folder that holds only a copy of the token. */
async function withTokenHome<T>(profile: string, token: string, read: (home: string) => Promise<T>): Promise<T> {
  const home = await mkdtemp(join(tmpdir(), "oren-antigravity-usage-"));
  try {
    const folder = join(home, ".gemini", "antigravity-cli");
    await mkdir(folder, { recursive: true, mode: 0o700 });
    await copyFile(join(profile, token), join(folder, token));
    await chmod(join(folder, token), 0o600);
    if (token === UNIFIED_TOKEN) await writeFile(join(folder, UNIFIED_MARKER), "");
    return await read(home);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}

/** The plan limits of the sign-in `launch` would run with; empty for one with no plan, such as an API key. */
export async function readAntigravityQuota(launch: Launch): Promise<QuotaPool[]> {
  const accountHome = launch.env["GEMINI_HOME"];
  const profile = join(accountHome || join(launch.env["HOME"] || homedir(), ".gemini"), "antigravity-acp");
  const token = await activeToken(profile);
  if (token) {
    return withTokenHome(profile, token, (home) =>
      readUsage(launch.command, { ...launch.env, HOME: home, USERPROFILE: home, AGY_CLI_FORCE_FILE_TOKEN_STORAGE: "1", AGY_ACP_FORCE_FILE_STORAGE: "1" }),
    );
  }
  // An account with no token must not fall through to the person's own sign-in.
  return accountHome ? [] : readUsage(launch.command, launch.env);
}

async function readUsage(command: string, env: NodeJS.ProcessEnv): Promise<QuotaPool[]> {
  const { stdout } = await run(command, ["usage", "--json"], {
    env: { ...env, AGY_CLI_DISABLE_AUTO_UPDATE: "true" },
    windowsHide: true,
    timeout: READ_TIMEOUT_MS,
  });
  return parseAntigravityUsage(stdout);
}
