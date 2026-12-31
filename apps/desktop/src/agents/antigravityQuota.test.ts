/** Antigravity's plan limits, read from a stand-in for `antigravity usage --json` in a temp home. */
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { parseAntigravityUsage, readAntigravityQuota } from "./antigravityQuota.js";
import { onWindows } from "../testing.js";

const usage = (buckets: unknown[], name = "Gemini Models") =>
  JSON.stringify({ status: "SUCCESS", command: { name: "usage", data: { groups: [{ name, buckets }] } } });

const WEEKLY = { id: "gemini-weekly", name: "Weekly Limit Remaining", window: "weekly", remaining_fraction: 0.75, reset_time: "2027-01-03T13:33:46Z" };

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A program that prints `output` and notes the home and token it ran with. */
function fakeAntigravity(output: string) {
  const dir = mkdtempSync(join(tmpdir(), "oren-agy-test-"));
  dirs.push(dir);
  const command = join(dir, "antigravity");
  const seen = join(dir, "seen");
  writeFileSync(
    command,
    `#!/bin/sh\necho "$HOME" > "${seen}"\ncat "$HOME/.gemini/antigravity-cli/antigravity-oauth-token" >> "${seen}" 2>/dev/null\ncat <<'JSON'\n${output}\nJSON\n`,
    { mode: 0o755 },
  );
  const launch = (env: Record<string, string>) => ({ command, args: [], env: { PATH: process.env["PATH"], HOME: join(dir, "home"), ...env } });
  return { dir, launch, seen: () => (existsSync(seen) ? readFileSync(seen, "utf8").trim().split("\n") : null) };
}

describe("Antigravity plan limits", () => {
  test("each window becomes a meter of what is used", () => {
    expect(parseAntigravityUsage(usage([WEEKLY, { id: "gemini-5h", window: "5h", remaining_fraction: 1, reset_time: "1970-01-01T00:00:00Z" }]))).toEqual([
      {
        poolId: "plan",
        label: "Plan",
        meters: [
          { meterId: "gemini-weekly", label: "Weekly limit", usedPercent: 25, window: "P7D", resetsAt: "2027-01-03T13:33:46.000Z" },
          // Not started: no reset to show.
          { meterId: "gemini-5h", label: "5-hour limit", usedPercent: 0, window: "PT5H" },
        ],
      },
    ]);
  });

  test("other makers' models on the plan are named, and an answer without numbers is no plan", () => {
    const [pool] = parseAntigravityUsage(usage([{ ...WEEKLY, id: "3p-weekly" }], "Claude and GPT models"));
    expect(pool?.meters[0]?.label).toBe("Claude and GPT · Weekly limit");
    expect(parseAntigravityUsage(usage([]))).toEqual([]);
    expect(() => parseAntigravityUsage(`{"status":"ERROR"}`)).toThrow();
  });

  test.skipIf(onWindows)("the normal sign-in is read in place", async () => {
    const agy = fakeAntigravity(usage([WEEKLY]));
    expect((await readAntigravityQuota(agy.launch({})))[0]?.meters).toHaveLength(1);
    expect(agy.seen()).toEqual([join(agy.dir, "home")]);
  });

  test.skipIf(onWindows)("an account is read through a private copy of its own token, deleted after", async () => {
    const agy = fakeAntigravity(usage([WEEKLY]));
    const account = join(agy.dir, "account");
    mkdirSync(join(account, "antigravity-acp"), { recursive: true });
    writeFileSync(join(account, "antigravity-acp", "antigravity-oauth-token"), "account-token");
    expect(await readAntigravityQuota(agy.launch({ GEMINI_HOME: account }))).toHaveLength(1);
    const [home, token] = agy.seen()!;
    expect(token).toBe("account-token");
    expect(home).not.toBe(join(agy.dir, "home"));
    expect(existsSync(home!)).toBe(false);
  });

  test("an account with no sign-in never answers with the person's own", async () => {
    const agy = fakeAntigravity(usage([WEEKLY]));
    expect(await readAntigravityQuota(agy.launch({ GEMINI_HOME: join(agy.dir, "empty") }))).toEqual([]);
    expect(agy.seen()).toBeNull();
  });
});
