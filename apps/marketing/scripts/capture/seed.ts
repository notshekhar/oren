/** A fresh home for the app: the teapot project, the agents and their models, and every thread's row. */
import { cp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { $ } from "bun";
import agents from "./agents.json";
import { BUN, DATABASE, FAKE_AGENT, MACHINE_NAME, OREN, RIG, SHELL, TEAPOT } from "./places";
import type { AgentId, Thread } from "./world/steps";

/** The parts of oren's store this uses; its own types come from another repository. */
export interface Store {
  readonly db: { close(): void };
  readonly settings: { set(key: string, value: unknown): void };
  readonly sessions: { create(session: object): unknown; setChoices(id: string, choices: object): void };
}

/** Nothing that reaches out, moves by itself or greets a new person. */
const QUIET = { "onboarding.done": true, "pet.on": false, "machines.tailscale": false, "machines.sharing": false } as const;

async function makeTeapot(): Promise<void> {
  await cp(join(import.meta.dir, "teapot"), TEAPOT, { recursive: true });
  const git = ["-c", "user.name=teapot", "-c", "user.email=teapot@example.com"];
  await $`git init -q -b main && git add . && git ${git} commit -qm "Release 1.9.2"`.cwd(TEAPOT);
}

/** What the terminals say before each command. */
const PROMPT = `${MACHINE_NAME} teapot $ `;

async function makePrograms(): Promise<void> {
  await Bun.write(FAKE_AGENT, `#!/bin/sh\nexec ${process.execPath} ${join(import.meta.dir, "agent/index.ts")}\n`);
  // Never as a login shell: macOS would add Homebrew to the PATH, and the app takes its PATH from here.
  await Bun.write(SHELL, `#!/bin/sh\n[ "$1" = "-l" ] && shift\nexport PS1="${PROMPT}"\nexec /bin/sh "$@"\n`);
  // For the terminals, whose tests really run.
  await Bun.write(BUN, `#!/bin/sh\nexec ${process.execPath} "$@"\n`);
  await $`chmod +x ${FAKE_AGENT} ${SHELL} ${BUN}`;
}

function seedAgents({ settings }: Store): void {
  const installed: Record<string, object> = {};
  for (const [id, agent] of Object.entries(agents)) {
    settings.set(`agent.${id}.configOptions`, agent.options);
    settings.set(`agent.${id}.configOptionsSource`, { ...("version" in agent ? { version: agent.version } : {}), readAt: Date.now() });
    if ("installed" in agent) installed[id] = { ...agent.installed, installedAt: Date.now(), command: FAKE_AGENT, node: false, args: [], env: { AGENT_ID: id } };
  }
  settings.set("agents.installed", installed);
}

export const choicesOf = ({ agent, model, options = {} }: Thread): { model: string; options: object[] } => ({
  model: `${agent satisfies AgentId}/${model}`,
  options: Object.entries(options).map(([id, value]) => ({ id, value })),
});

function seedThread({ sessions }: Store, thread: Thread): void {
  sessions.create({ id: thread.id, cwd: TEAPOT, provider: thread.agent, model: thread.model, name: thread.title });
  sessions.setChoices(thread.id, choicesOf(thread));
}

export async function seed(threads: readonly Thread[], prepare?: (store: Store) => Promise<void> | void): Promise<void> {
  await rm(RIG, { recursive: true, force: true });
  await mkdir(join(RIG, "home"), { recursive: true });
  await Promise.all([makeTeapot(), makePrograms()]);
  const { openStore } = (await import(join(OREN, "src/store/index.ts"))) as { openStore(path: string): Store };
  const store = openStore(DATABASE);
  for (const [key, value] of Object.entries(QUIET)) store.settings.set(key, value);
  seedAgents(store);
  for (const thread of threads) seedThread(store, thread);
  await prepare?.(store);
  store.db.close();
}
