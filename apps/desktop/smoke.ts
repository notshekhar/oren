/**
 * Starts a packaged oren, with a home of its own, and uses what differs between
 * systems: its page, a terminal, git, and the agents' programs, which it
 * downloads. A build that fails any of it is not released.
 *
 *     bun smoke.ts <the program> [where to put a picture of the page]
 */
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { openStore } from "./src/store/index.js";

const [program, picture] = process.argv.slice(2);
if (!program) throw new Error("which program?");

const PORT = 47_911;
const LOOKS_EVERY = 500;
const START_TIMEOUT = 90_000;
/** Each agent's program is a download of a hundred megabytes and more. */
const AGENT_TIMEOUT = 300_000;
const repo = resolve(import.meta.dir, "..", "..");

/** One page of the app over Chrome's debugging protocol. */
class Page {
  readonly #socket: WebSocket;
  readonly #answers = new Map<number, (message: { result?: any; error?: { message: string } }) => void>();
  #asked = 0;

  private constructor(socket: WebSocket) {
    this.#socket = socket;
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(String(data));
      this.#answers.get(message.id)?.(message);
      this.#answers.delete(message.id);
    };
  }

  static async open(url: string): Promise<Page> {
    const socket = new WebSocket(url);
    await new Promise((opened, failed) => Object.assign(socket, { onopen: opened, onerror: failed }));
    return new Page(socket);
  }

  async ask(method: string, params: object = {}): Promise<any> {
    const id = ++this.#asked;
    const answer = new Promise<{ result?: any; error?: { message: string } }>((resolveAnswer) => this.#answers.set(id, resolveAnswer));
    this.#socket.send(JSON.stringify({ id, method, params }));
    const { result, error } = await answer;
    if (error) throw new Error(error.message);
    return result;
  }

  /** The value of `expression`, awaited. */
  async run<T>(expression: string): Promise<T> {
    const { result, exceptionDetails } = await this.ask("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value as T;
  }

  close(): void {
    this.#socket.close();
  }
}

async function until<T>(what: string, timeout: number, look: () => Promise<T | null | undefined | false>): Promise<T> {
  for (const end = Date.now() + timeout; Date.now() < end; await Bun.sleep(LOOKS_EVERY)) {
    const found = await look().catch(() => null);
    if (found) return found;
  }
  throw new Error(`${what} did not come within ${timeout / 1000} s`);
}

/** The main window once it has drawn its sidebar. */
async function mainPage(): Promise<Page> {
  const url = await until("the window", START_TIMEOUT, async () => {
    const pages = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()) as { type: string; url: string; webSocketDebuggerUrl: string }[];
    return pages.find((page) => page.type === "page" && page.url.startsWith("app://") && !page.url.includes("pet.html"))?.webSocketDebuggerUrl;
  });
  const page = await Page.open(url);
  await until("the sidebar", START_TIMEOUT, () => page.run<boolean>(`document.body.innerText.includes("Add project")`));
  return page;
}

async function checkTerminal(page: Page): Promise<void> {
  const pane = { threadId: "smoke", terminalId: "term-1" };
  await page.run(`loop.pty.open(${JSON.stringify({ ...pane, cwd: homedir(), cols: 100, rows: 30 })})`);
  // Worked out by the shell, so what is typed is not mistaken for its answer.
  await page.run(`loop.pty.write("smoke", "term-1", "echo oren-$(40+2)\\r")`.replace("$(40+2)", process.platform === "win32" ? "$(40+2)" : "$((40+2))"));
  await until("the terminal's answer", START_TIMEOUT, async () => (await page.run<{ history: string } | null>(`loop.pty.snapshot("smoke", "term-1")`))?.history.includes("oren-42"));
  await page.run(`loop.pty.close("smoke", "term-1")`);
}

async function checkGit(page: Page): Promise<void> {
  const files = await page.run<unknown[]>(`loop.fs.list(${JSON.stringify(repo)}).then((found) => Array.isArray(found) ? found : found.entries)`);
  if (!(files?.length > 0)) throw new Error("it lists no files");
  await page.run(`loop.git.status(${JSON.stringify(repo)})`);
}

/** Downloads the agent's program, starts it and talks to it. Nobody is signed in here, and that is fine. */
async function checkAgent(page: Page, agentId: string): Promise<void> {
  const row = await Promise.race([
    page.run<{ state: string; error?: string }>(`loop.call("agents.refresh", { agentId: ${JSON.stringify(agentId)} })`),
    Bun.sleep(AGENT_TIMEOUT).then(() => ({ state: "too slow", error: "it took too long" })),
  ]);
  if (row.error) throw new Error(row.error);
  console.log(`  ${agentId}: ${row.state}`);
}

async function savePicture(page: Page, path: string): Promise<void> {
  const { data } = await page.ask("Page.captureScreenshot", { format: "png" });
  await writeFile(path, Buffer.from(data, "base64"));
}

/** oren as somebody finds it who has seen its story. */
async function makeHome(): Promise<string> {
  const home = await mkdtemp(join(tmpdir(), "oren-smoke-"));
  const store = openStore(join(home, "oren.db"));
  store.settings.set("onboarding.done", true);
  store.db.close();
  return home;
}

const home = await makeHome();
const app = Bun.spawn([program, `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(home, "profile")}`], {
  env: { ...process.env, OREN_HOME: home },
  stdout: "inherit",
  stderr: "inherit",
});
const failures: string[] = [];

async function check(name: string, work: () => Promise<void>): Promise<void> {
  try {
    await work();
    console.log(`✓ ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(`✗ ${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

await check("the window opens", async () => {
  const page = await mainPage();
  await check("a terminal answers", () => checkTerminal(page));
  await check("files and git", () => checkGit(page));
  for (const agentId of ["claude-code", "codex-cli"]) await check(`${agentId} starts`, () => checkAgent(page, agentId));
  if (picture) await savePicture(page, picture);
  page.close();
});
if (app.exitCode !== null) failures.push(`the app went away by itself (${app.exitCode})`);
app.kill();
await app.exited;
// Windows lets go of an app's files a moment after it is gone.
await rm(home, { recursive: true, force: true, maxRetries: 20, retryDelay: 500 }).catch((error) => console.log(`could not delete ${home}: ${error}`));
if (failures.length > 0) console.log(`failed: ${failures.join(", ")}`);
process.exit(failures.length > 0 ? 1 : 0);
