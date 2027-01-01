/** The built app, run off screen, and a hand on it through Chrome's debugging protocol. */
import { join } from "node:path";
import { shiftClock, shiftToAfternoon } from "./clock.cjs";
import { DEBUG_PORT, MACHINE_NAME, OREN, OREN_HOME, PATH, RIG, SCENE, SHELL, TAILNET_FOLDER } from "./places";

export interface Size {
  readonly width: number;
  readonly height: number;
}
export interface Box extends Size {
  readonly x: number;
  readonly y: number;
}
export type Theme = "light" | "dark";

type Reply = { result?: any; error?: { message: string } };

/** Pictures have two pixels for each of the page's, for sharp screens. */
const DENSITY = 2;

/** Added to every clock, so "Today" holds the same threads whenever this runs. A film shows a turn being timed, which needs the real one. */
export const CLOCK_SHIFT_MS = SCENE === "film-app" ? 0 : shiftToAfternoon();

export class App {
  readonly #process: Bun.Subprocess;
  readonly #socket: WebSocket;
  readonly #waiting = new Map<number, (reply: Reply) => void>();
  #lastId = 0;
  #density = DENSITY;

  private constructor(process: Bun.Subprocess, socket: WebSocket) {
    this.#process = process;
    this.#socket = socket;
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(String(data)) as Reply & { id?: number };
      if (message.id !== undefined) this.#waiting.get(message.id)?.(message);
    };
  }

  /** Its window can't be seen, so nobody would notice one that outlives this program, however it ends. */
  static #endWithThis(app: Bun.Subprocess): void {
    process.on("exit", () => app.kill());
    for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(1));
  }

  static async start(): Promise<App> {
    const electron = join(OREN, "node_modules/electron/dist/Electron.app/Contents/MacOS/Electron");
    const env = { OREN_HOME, HOME: join(RIG, "home"), PATH, SHELL, CLOCK_SHIFT_MS: String(CLOCK_SHIFT_MS), MACHINE_NAME, TAILNET_FOLDER, BUN: process.execPath };
    const electronApp = Bun.spawn([electron, "-r", join(import.meta.dir, "hidden.cjs"), `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${join(RIG, "profile")}`, OREN], {
      env, stdout: Bun.file(join(RIG, "app.log")), stderr: Bun.file(join(RIG, "app-errors.log")),
    });
    App.#endWithThis(electronApp);
    const socket = new WebSocket(await pageAddress());
    await new Promise((resolve) => (socket.onopen = resolve));
    const app = new App(electronApp, socket);
    await app.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    await app.send("Page.enable");
    await app.send("Page.addScriptToEvaluateOnNewDocument", { source: `(${shiftClock})(${CLOCK_SHIFT_MS})` });
    return app;
  }

  async stop(): Promise<void> {
    this.#socket.close();
    this.#process.kill();
    await this.#process.exited;
  }

  /** A command of the protocol. */
  async send(method: string, params: object = {}): Promise<any> {
    const id = ++this.#lastId;
    const { result, error } = await new Promise<Reply>((resolve) => {
      this.#waiting.set(id, resolve);
      this.#socket.send(JSON.stringify({ id, method, params }));
    });
    if (error) throw new Error(`${method}: ${error.message}`);
    return result;
  }

  /** `userGesture`: as if a person had just pressed something. */
  async run(expression: string, { userGesture = false } = {}): Promise<any> {
    const { result, exceptionDetails } = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  /** Calls the app's own core, as its window does. */
  call = (method: string, params: object): Promise<any> => this.run(`window.loop.call(${JSON.stringify(method)}, ${JSON.stringify(params)})`);

  async until(condition: string, what = condition, seconds = 10): Promise<void> {
    for (let tries = 0; tries < seconds * 10; tries++) {
      if (await this.run(condition).catch(() => false)) return;
      await Bun.sleep(100);
    }
    throw new Error(`Waited too long for ${what}`);
  }

  /** oren draws itself a little smaller than its styles say. How much of a point, on a picture, one of its pixels is. */
  zoom = async (): Promise<number> => (await this.run("devicePixelRatio")) / this.#density;

  async look(size: Size, theme: Theme, density = DENSITY): Promise<void> {
    this.#density = density;
    await this.send("Emulation.setDeviceMetricsOverride", { ...size, deviceScaleFactor: density, mobile: false });
    await this.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
  }

  reload = (): Promise<void> => this.send("Page.reload");

  async picture(clip?: Box): Promise<Buffer> {
    const { data } = await this.send("Page.captureScreenshot", { format: "png", ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
    return Buffer.from(data, "base64");
  }
}

async function pageAddress(): Promise<string> {
  for (let tries = 0; tries < 80; tries++) {
    const pages = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`).then((reply) => reply.json() as Promise<any[]>).catch(() => []);
    const page = pages.find(({ type, url }) => type === "page" && !url.includes("pet"));
    if (page) return page.webSocketDebuggerUrl;
    await Bun.sleep(250);
  }
  throw new Error("The app didn't open");
}
