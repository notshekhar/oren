/**
 * Mini apps as they really run: the worker as the build makes it, under
 * Electron's own Node, which has the SQLite and the TypeScript it uses.
 */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { APP_CALL_PATH, appPageUrl, type AppDataChange, type MiniApp } from "@oren/genui/app";

import { replyScript } from "../core/testing.js";
import { miniAppHandlers } from "../core/handlers/miniApps.js";
import type { SourceOn } from "../machines/source.js";
import { connectLocalhost } from "../machines/tunnel.js";
import { FakeNetwork, pairMachines, testMachine, until } from "../machines/testing.js";
import { McpSession } from "../mcp/protocol.js";
import { miniAppTools } from "../mcp/tools/miniApps.js";
import { openStore } from "../store/index.js";
import { listProcesses } from "../system/processes.js";
import { answerAppRequest } from "./appServer.js";
import { MiniApps, type AppPreview, type AppShot } from "./index.js";
import { onWindows } from "../testing.js";

const electron = (() => {
  try {
    return createRequire(import.meta.url)("electron") as string;
  } catch {
    return null;
  }
})();

const SERVER = `
interface Drink { kind: string }
export default {
  schema: ["CREATE TABLE drinks (id INTEGER PRIMARY KEY, kind TEXT NOT NULL)"],
  actions: {
    add: { description: "Log a drink", input: { kind: { type: "string", enum: ["water", "coffee"] } },
      run({ kind }: Drink, { db }) { db.run("INSERT INTO drinks (kind) VALUES (?)", [kind]); } },
    all: { run: (_: unknown, { db }) => db.all("SELECT kind FROM drinks ORDER BY id").map((row: Drink) => row.kind) },
    addThenFail: { run(_: unknown, { db }) { db.run("INSERT INTO drinks (kind) VALUES ('half')"); throw new Error("changed my mind"); } },
  },
};`;
const PAGE = "<!doctype html><h1>Drinks</h1>";

let bundle: string;
beforeAll(async () => {
  bundle = mkdtempSync(join(tmpdir(), "oren-app-worker-"));
  const result = await Bun.build({ entrypoints: [join(import.meta.dir, "appWorker.ts")], outdir: bundle, target: "node", format: "cjs", naming: "worker.cjs" });
  if (!result.success) throw new Error(result.logs.map(String).join("\n"));
});
afterAll(() => rmSync(bundle, { recursive: true, force: true }));

const cleanups: (() => void)[] = [];
afterEach(() => cleanups.splice(0).forEach((clean) => clean()));

const drawn = (console: AppShot["console"] = []): AppPreview => async () => ({ png: Buffer.from("png"), console });

function setup({ preview = drawn(), idleMs, actionTimeoutMs = 10_000 }: { preview?: AppPreview; idleMs?: number; actionTimeoutMs?: number } = {}) {
  const home = mkdtempSync(join(tmpdir(), "oren-apps-"));
  const store = openStore(join(home, "oren.db"));
  store.sessions.create({ id: "thread-1", cwd: home, provider: "claude", model: "default" } as Parameters<typeof store.sessions.create>[0]);
  const seen: MiniApp[] = [];
  const news: AppDataChange[] = [];
  const deleted: string[] = [];
  const trashed = join(home, "trashed");
  const open = () => {
    const apps = new MiniApps({
      root: join(home, "apps"),
      store: store.miniApps,
      runtime: { worker: join(bundle, "worker.cjs"), execPath: electron!, actionTimeoutMs },
      preview,
      changed: (app) => seen.push(app),
      dataChanged: (change) => news.push(change),
      deleted: (id) => deleted.push(id),
      trash: async (path) => renameSync(path, trashed),
      idleMs,
    });
    cleanups.unshift(() => apps.stop());
    return apps;
  };
  cleanups.push(() => {
    store.db.close();
    rmSync(home, { recursive: true, force: true });
  });
  return { home, store, seen, news, deleted, trashed, open, apps: open() };
}

const text = (files: Record<string, string>) => Object.fromEntries(Object.entries(files).map(([path, body]) => [path, Buffer.from(body)]));

async function make(apps: MiniApps, server = SERVER, tries: { action: string; input: unknown }[] = []) {
  const outcome = await apps.save({ sessionId: "thread-1", face: { name: "Sips" }, files: text({ "server.ts": server, "page/index.html": PAGE }), tries });
  if (!outcome.app) throw new Error(outcome.problem!);
  return outcome.app;
}

/** This machine's core, with nothing in it but the apps. */
const only = (apps: MiniApps): SourceOn => {
  const handlers = miniAppHandlers(apps);
  return () => ({ call: async (method, params) => handlers[method]!(params as Record<string, unknown>), readFile: async () => null, connect: connectLocalhost });
};
const ask = async (apps: MiniApps, id: string, action: string, input: unknown = {}) => JSON.parse(await apps.call(id, action, JSON.stringify(input))) as unknown;
const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const workers = async () => (await listProcesses()).filter(({ pid, command }) => command.includes(join(bundle, "worker.cjs")) && isAlive(pid));
/** Waits for the end itself, however long a busy machine takes; one that never comes fails the test by its time. */
const allWorkersEnd = async () => {
  while ((await workers()).length > 0) await Bun.sleep(50);
};

/** Longer than it takes to list the processes, which on Windows is seconds. */
const IDLE_MS = onWindows ? 10_000 : 1_500;

describe.skipIf(!electron)("an app on another machine", () => {
  async function twoMachines() {
    const network = new FakeNetwork();
    const root = mkdtempSync(join(tmpdir(), "oren-apps-"));
    const studio = testMachine(network, "studio", replyScript, undefined, { root, runtime: { worker: join(bundle, "worker.cjs"), execPath: electron! }, preview: drawn() });
    const laptop = testMachine(network, "laptop", replyScript);
    studio.tailnet.start();
    laptop.tailnet.start();
    await studio.machines.call("machines.setSharing", { on: true });
    const machineId = await pairMachines(laptop, studio, "studio");
    const apps = studio.core.miniApps!;
    const { sessionId } = (await studio.core.call("session.create", { provider: "claude-code", model: "claude-code/default" })) as { sessionId: string };
    const files = { ...text({ "server.ts": SERVER, "page/index.html": PAGE }), "page/dot.png": Buffer.from([0, 255, 128]) };
    const { app } = await apps.save({ sessionId, face: { name: "Sips" }, files, tries: [] });
    const request = (path: string, init?: RequestInit) => answerAppRequest(laptop.machines.source, new Request(new URL(path, appPageUrl(app!.id, machineId)), init));
    const stop = async () => {
      await laptop.stop();
      await studio.stop();
      for (const dir of [root, laptop.dir, studio.dir]) rmSync(dir, { recursive: true, force: true });
    };
    return { apps, app: app!, request, studio, stop };
  }

  test("shows its page here and does its actions there", async () => {
    const { apps, app, request, stop } = await twoMachines();
    expect(await (await request("/")).text()).toContain("<h1>Drinks</h1>");
    expect(new Uint8Array(await (await request("/dot.png")).arrayBuffer())).toEqual(new Uint8Array([0, 255, 128]));
    expect((await request("/none.js")).status).toBe(404);
    const post = async (action: string, input: unknown = {}) =>
      (await (await request(APP_CALL_PATH, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, input }) })).json()) as unknown;
    expect(await post("add", { kind: "water" })).toEqual({ value: null });
    expect(await post("all")).toEqual({ value: ["water"] });
    expect(await post("addThenFail")).toEqual({ error: expect.stringContaining("changed my mind") });
    expect(await ask(apps, app.id, "all")).toEqual(["water"]);
    await stop();
  });

  test("says why there is no page: that machine is away, or its oren is too old", async () => {
    const { request, studio, stop } = await twoMachines();
    await studio.machines.call("machines.setSharing", { on: false });
    await until(async () => (await (await request("/")).text()).includes("studio is offline"));
    await stop();
    const old: SourceOn = () => ({ call: () => Promise.reject(new Error("Method not found: app.page")), readFile: async () => null, connect: connectLocalhost });
    expect(await (await answerAppRequest(old, new Request("oren-app://app.studio/"))).text()).toContain("Update oren on the computer");
  });
});

describe.skipIf(!electron)("a mini app", () => {
  test("keeps its data when oren starts again", async () => {
    const { apps, open } = setup();
    const { id } = await make(apps);
    await ask(apps, id, "add", { kind: "water" });
    apps.stop();
    const later = open();
    expect(await ask(later, id, "all")).toEqual(["water"]);
    expect(later.get(id)).toMatchObject({ name: "Sips", state: "running", version: 1 });
  });

  test("keeps its data through a change, and what was tried on the draft isn't in it", async () => {
    const { apps } = setup();
    const { id } = await make(apps, SERVER, [{ action: "add", input: { kind: "coffee" } }]);
    expect(await ask(apps, id, "all")).toEqual([]);
    await ask(apps, id, "add", { kind: "water" });
    const server = SERVER.replace('NOT NULL)"]', 'NOT NULL)", "ALTER TABLE drinks ADD COLUMN size INTEGER DEFAULT 3"]').replace("SELECT kind", "SELECT kind || size AS kind");
    const outcome = await apps.save({ id, sessionId: "thread-1", face: {}, files: text({ "server.ts": server }), tries: [{ action: "add", input: { kind: "coffee" } }, { action: "all", input: {} }] });
    expect(outcome.answers.at(-1)).toEqual({ action: "all", answer: '["water3","coffee3"]' });
    expect(outcome.app).toMatchObject({ id, name: "Sips", version: 2 });
    expect(await ask(apps, id, "all")).toEqual(["water3"]);
  });

  test("a change that doesn't work leaves the app as it was, and no draft behind", async () => {
    const { apps, home } = setup();
    const { id } = await make(apps);
    await ask(apps, id, "add", { kind: "water" });
    const change = async (files: Record<string, string>) => (await apps.save({ id, sessionId: "thread-1", face: {}, files: text(files), tries: [{ action: "all", input: {} }] })).problem;
    expect(await change({ "server.ts": SERVER.replace("db.all(", "nope(") })).toContain("'nope' is not defined");
    expect(await change({ "server.ts": SERVER.replace("kind TEXT", "kind INTEGER") })).toContain("has already run on the saved data");
    expect(await change({ "server.ts": "export default {" })).toContain("server.ts");
    expect(await ask(apps, id, "all")).toEqual(["water"]);
    expect(apps.get(id).version).toBe(1);
    expect(readdirSync(join(home, "apps", "drafts"))).toEqual([]);
  });

  test("a page with errors is not shown to the person", async () => {
    const { apps } = setup({ preview: drawn([{ level: "error", text: "Uncaught ReferenceError: chart" }]) });
    await expect(make(apps)).rejects.toThrow("Uncaught ReferenceError: chart");
    expect(apps.list()).toEqual([]);
  });

  test("an action that fails changes nothing, and says what was wrong", async () => {
    const { apps } = setup();
    const { id } = await make(apps);
    await expect(ask(apps, id, "addThenFail")).rejects.toThrow("changed my mind");
    await expect(ask(apps, id, "add", { kind: "wine" })).rejects.toThrow('"kind" must be one of water, coffee');
    await expect(ask(apps, id, "add")).rejects.toThrow('needs "kind"');
    expect(await ask(apps, id, "all")).toEqual([]);
    expect(apps.log(id).map(({ text: line }) => line).join("\n")).toContain("server.ts:9");
  });

  test("stops when nobody uses it, starts again by itself, and is gone when oren quits", async () => {
    const { apps, seen } = setup({ idleMs: IDLE_MS });
    const { id } = await make(apps);
    await apps.start(id);
    expect(await workers()).toHaveLength(1);
    await allWorkersEnd();
    expect(apps.get(id).state).toBe("stopped");
    expect(await ask(apps, id, "all")).toEqual([]);
    apps.stop();
    await allWorkersEnd();
    expect(seen.map(({ state }) => state).slice(-2)).toEqual(["running", "stopped"]);
  }, 60_000);

  test("one that can't start says why, and starts once it is mended", async () => {
    const { apps, home, seen } = setup();
    const { id } = await make(apps);
    const file = join(home, "apps", id, "code", "server.ts");
    writeFileSync(file, "throw new Error('broken on purpose')");
    await expect(apps.start(id)).rejects.toThrow("broken on purpose");
    expect(apps.get(id)).toMatchObject({ state: "failed", error: expect.stringContaining("broken on purpose") });
    const news = seen.length;
    await expect(ask(apps, id, "all")).rejects.toThrow("broken on purpose");
    // An action doesn't try again, or the page and the start would set each other off forever.
    expect(seen).toHaveLength(news);
    writeFileSync(file, SERVER);
    await apps.start(id);
    expect(apps.get(id)).toMatchObject({ state: "running", error: null });
  });
});

describe.skipIf(!electron)("an app's versions", () => {
  const change = async (apps: MiniApps, id: string, name: string, files: Record<string, string>) => {
    const { app, problem } = await apps.save({ id, sessionId: "thread-1", face: { name }, files: text(files), tries: [] });
    if (!app) throw new Error(problem!);
  };
  const WITH_SIZE = SERVER.replace('NOT NULL)"]', 'NOT NULL)", "ALTER TABLE drinks ADD COLUMN size INTEGER DEFAULT 3"]');

  test("the one before comes back on today's data, and so does the one it replaced", async () => {
    const { apps } = setup();
    const { id } = await make(apps);
    await change(apps, id, "Drinks", { "server.ts": WITH_SIZE, "page/index.html": "<h1>Better</h1>" });
    await ask(apps, id, "add", { kind: "coffee" });

    // The older code lacks the last schema step; the data keeps what it did.
    expect(await apps.restore(id, 1)).toMatchObject({ name: "Sips", version: 3 });
    expect((await apps.pageFile(id, "index.html"))?.toString()).toBe(PAGE);
    expect(await ask(apps, id, "all")).toEqual(["coffee"]);

    const versions = await apps.versions(id);
    expect(versions.map(({ version, name }) => [version, name])).toEqual([[2, "Drinks"], [1, "Sips"]]);
    expect(existsSync(versions[0]!.pictures.light)).toBe(true);
    await apps.restore(id, 2);
    expect((await apps.pageFile(id, "index.html"))?.toString()).toBe("<h1>Better</h1>");
    expect(await ask(apps, id, "all")).toEqual(["coffee"]);
  });

  test("one that doesn't work any more leaves the app as it is", async () => {
    let console: AppShot["console"] = [];
    const { apps } = setup({ preview: async () => ({ png: Buffer.from("png"), console }) });
    const { id } = await make(apps);
    await change(apps, id, "Drinks", { "page/index.html": "<h1>Better</h1>" });
    console = [{ level: "error", text: "no such thing" }];
    await expect(apps.restore(id, 1)).rejects.toThrow("no such thing");
    await expect(apps.restore(id, 9)).rejects.toThrow("not kept");
    expect(apps.get(id)).toMatchObject({ name: "Drinks", version: 2 });
    expect(await apps.versions(id)).toHaveLength(1);
  });

  test("the last ten are kept", async () => {
    const { apps } = setup();
    const { id } = await make(apps);
    for (let n = 2; n <= 12; n += 1) await change(apps, id, `Sips ${n}`, { "page/index.html": `<h1>${n}</h1>` });
    expect((await apps.versions(id)).map(({ version }) => version)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  });
});

describe.skipIf(!electron)("a deleted app", () => {
  test("goes to the trash with its data, and stops", async () => {
    const { apps, home, deleted, trashed } = setup();
    const { id } = await make(apps);
    await ask(apps, id, "add", { kind: "water" });
    await apps.delete(id);
    await allWorkersEnd();
    expect(deleted).toEqual([id]);
    expect(apps.list()).toEqual([]);
    expect(existsSync(join(trashed, "data", "app.db"))).toBe(true);
    expect(readdirSync(join(home, "apps"))).toEqual(["drafts"]);
  });

  test("stays, and works, when it can't be put there", async () => {
    const { apps, deleted, trashed } = setup();
    const { id } = await make(apps);
    await ask(apps, id, "add", { kind: "water" });
    mkdirSync(join(trashed, "full"), { recursive: true });
    await expect(apps.delete(id)).rejects.toThrow();
    expect(deleted).toEqual([]);
    expect(await ask(apps, id, "all")).toEqual(["water"]);
  });
});

test.skipIf(!electron)("an action that writes is news, with the page that did it; one that only reads, fails or is tried on a draft is not", async () => {
  const { apps, news } = setup();
  const { id } = await make(apps, SERVER, [{ action: "add", input: { kind: "coffee" } }]);
  await ask(apps, id, "all");
  await ask(apps, id, "addThenFail").catch(() => undefined);
  expect(news).toEqual([]);
  await ask(apps, id, "add", { kind: "water" });
  await answerAppRequest(only(apps), new Request(`oren-app://${id}/.oren/call`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "add", input: { kind: "water" }, page: "p1" }) }));
  expect(news).toEqual([{ id, page: null }, { id, page: "p1" }]);
});

describe.skipIf(!electron)("the box", () => {
  /** An app whose `out` action runs `code` and gives back what it came to. */
  async function boxed(options: Parameters<typeof setup>[0] = {}) {
    const setUp = setup(options);
    const run = `export default { schema: ["CREATE TABLE t (a)"], actions: {
      out: { input: { code: { type: "string" } }, run: ({ code }, { db }) => new Function("db", code)(db) },
      load: { input: { name: { type: "string" } }, run: ({ name }) => import(name).then(() => "loaded") },
      wait: { run: () => new Promise(() => {}) },
    } };`;
    const { id } = await make(setUp.apps, run);
    return { ...setUp, id, out: (code: string) => ask(setUp.apps, id, "out", { code }) };
  }

  test("has no way to files, the network, programs, other processes or oren", async () => {
    const { out, apps, id } = await boxed();
    const names = ["process", "require", "module", "fetch", "WebSocket", "XMLHttpRequest", "Buffer", "Deno", "Bun", "electron", "std", "os", "__sql", "__log", "WebAssembly"];
    expect(await out(`return ${JSON.stringify(names)}.filter((name) => name in globalThis)`)).toEqual([]);
    // The functions oren gave it are the box's own, and lead nowhere else.
    expect(await out("return db.run.constructor('return typeof process + typeof require')()")).toBe("undefinedundefined");
    for (const name of ["node:fs", "fs", "node:child_process", "electron", "https://example.com/a.js", "/etc/passwd", "../../../oren.db", "file:///etc/passwd"]) {
      await expect(ask(apps, id, "load", { name })).rejects.toThrow("There is no");
    }
  });

  test("its SQL can't leave its own file", async () => {
    const { out, home } = await boxed();
    const target = join(home, "outside.db");
    const secrets = new DatabaseSync(target);
    secrets.exec("CREATE TABLE secrets (a); INSERT INTO secrets VALUES ('mine')");
    secrets.close();
    mkdirSync(join(home, "elsewhere"));
    const sql = (statement: string) => out(`return db.all(${JSON.stringify(statement)})`);
    await expect(sql(`ATTACH '${target}' AS other`)).rejects.toThrow("not authorized");
    await expect(sql(`VACUUM INTO '${join(home, "copy.db")}'`)).rejects.toThrow();
    await expect(sql(`SELECT load_extension('/tmp/x')`)).rejects.toThrow();
    await expect(sql(`SELECT readfile('/etc/passwd')`)).rejects.toThrow("no such function");
    await expect(sql(`PRAGMA temp_store_directory = '${join(home, "elsewhere")}'`)).rejects.toThrow("not authorized");
    await expect(sql("PRAGMA max_page_count = 4294967294")).rejects.toThrow("not authorized");
    await expect(sql("COMMIT")).rejects.toThrow("not authorized");
    await expect(sql("SELECT 1; DELETE FROM t")).rejects.toThrow("one statement");
    expect(existsSync(join(home, "copy.db"))).toBe(false);
  });

  // Filling the memory takes a slow machine seconds, so this has the app's normal deadline and time to reach it.
  test(
    "a memory without bound costs only the action",
    async () => {
      const { out } = await boxed();
      await expect(out("const all = []; for (;;) all.push(new Array(100000).fill(1))")).rejects.toThrow("memory");
      expect(await out("return 1 + 1")).toBe(2);
    },
    20_000,
  );

  test("a loop without end and a wait for nothing cost only the action", async () => {
    const { out, apps, id } = await boxed({ actionTimeoutMs: 1_000 });
    await expect(out("for (;;);")).rejects.toThrow("never ends");
    await expect(ask(apps, id, "wait")).rejects.toThrow("never happens");
    expect(await out("return 1 + 1")).toBe(2);
  });

  test("a query without end ends the app, and the next action starts it again", async () => {
    const { out } = await boxed({ actionTimeoutMs: 1_000 });
    await expect(out('return db.all("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n) SELECT count(*) FROM n")')).rejects.toThrow("did not answer");
    expect(await out("return 1 + 1")).toBe(2);
  });

  test("files outside the app can't be written or served", async () => {
    const { apps, id } = await boxed();
    for (const path of ["../outside.ts", "/tmp/a.ts", "page/../../a.html", "page/.hidden", "a/../b.ts", "data/app.db"]) {
      await expect(apps.save({ id, sessionId: "thread-1", face: {}, files: text({ [path]: "x" }), tries: [] })).rejects.toThrow("can't be a file");
    }
    for (const path of ["../server.ts", "../../data/app.db", "..\\server.ts", "/etc/passwd"]) expect(await apps.pageFile(id, path)).toBeNull();
    expect((await apps.pageFile(id, "index.html"))?.toString()).toBe(PAGE);
  });
});

describe.skipIf(!electron)("an app's address", () => {
  test("serves its page and does its actions, for that page only", async () => {
    const { apps } = setup();
    const { id } = await make(apps);
    const url = `oren-app://${id}`;
    const page = await answerAppRequest(only(apps), new Request(`${url}/`));
    expect(await page.text()).toContain("<h1>Drinks</h1>");
    expect(page.headers.get("content-security-policy")).toContain("connect-src 'self'");
    const post = async (type: string, body: unknown) => {
      const response = await answerAppRequest(only(apps), new Request(`${url}/.oren/call`, { method: "POST", headers: { "content-type": type }, body: JSON.stringify(body) }));
      return (await response.json()) as unknown;
    };
    expect(await post("application/json", { action: "add", input: { kind: "water" } })).toEqual({ value: null });
    // What another page's request is turned into on its way.
    expect(await post("text/plain;charset=UTF-8", { action: "add", input: { kind: "water" } })).toEqual({ error: "Only the app's own page can use its actions." });
    expect(await post("application/json", { action: "all", input: {} })).toEqual({ value: ["water"] });
    expect((await answerAppRequest(only(apps), new Request(`${url}/../data/app.db`))).status).toBe(404);
    expect((await answerAppRequest(only(apps), new Request("oren-app://nobody/"))).status).toBe(404);
  });
});

describe.skipIf(!electron)("the agent's tools", () => {
  test("save, list and read an app, and hear why one was not saved", async () => {
    const { apps } = setup();
    const mcp = new McpSession(() => miniAppTools(apps), { sessionId: "thread-1" }, { name: "oren", version: "0", instructions: "" });
    const call = async (name: string, args: Record<string, unknown>) => {
      const response = await mcp.handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
      const { content, isError } = (response as { result: { content: { text: string; type: string }[]; isError?: boolean } }).result;
      return { text: content[0]!.text, images: content.length - 1, isError: isError === true };
    };
    const files = { "server.ts": SERVER, "page/index.html": PAGE };
    const saved = await call("app_save", { name: "Sips", icon: "cup", color: "orange", files, try: [{ action: "add", input: { kind: "water" } }] });
    expect(saved).toMatchObject({ isError: false, images: 2 });
    const { id } = JSON.parse(saved.text.split("\n")[0]!) as { id: string };
    expect((await call("app_list", {})).text).toContain(id);
    expect((await call("app_guide", {})).text).toContain("schema: SQLite statements");
    expect((await call("app_read", { id })).text).toContain("=== page/index.html");
    expect(JSON.parse((await call("app_run", { id })).text)).toMatchObject({ name: "Sips", actions: [{ name: "add", description: "Log a drink" }, { name: "all" }, {}] });
    expect((await call("app_run", { id, action: "add", input: { kind: "coffee" } })).isError).toBe(false);
    expect((await call("app_run", { id, action: "all" })).text).toBe('["coffee"]');
    expect(await call("app_run", { id, action: "add", input: { kind: "tea" } })).toMatchObject({ isError: true });
    const refused = await call("app_save", { id, files: {}, try: [{ action: "add", input: { kind: "tea" } }] });
    expect(refused).toMatchObject({ isError: true });
    expect(refused.text).toStartWith("Not saved. ");
    expect((await call("app_save", { name: "x", icon: "skull", files })).text).toContain("icon must be one of");
  });
});
