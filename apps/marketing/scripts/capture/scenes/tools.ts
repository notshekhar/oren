/** The rest of the window, one close-up of each: the panels beside a chat, what is left of the plans, a worktree and a goal. */
import { Album } from "../album";
import type { App } from "../app";
import { chatOnly, type Frame, part } from "../frames";
import { click, clearInput, labelled, press, sendIt, startingWith, type, withText } from "../hand";
import { hideTheRestless } from "../pictures";
import { TEAPOT } from "../places";
import { play } from "../play";
import { goTo, open, showSidebar, unfoldInput } from "../view";
import { addTests, KETTLE, makeDatabase, REQUESTS, startKettle, TEAPOT_DATABASE } from "../world/teapotData";
import { GOAL, tools as thread } from "../world/tools";
import type { Scene } from "./scene";

const MOMENT_MS = 900;
/** Beside the chat, as wide as somebody dragged it: 548 of the picture's pixels. */
const PANEL_WIDTH = 600;
/** Over the chat, in a window too narrow for both. */
const SMALL_PANEL = { x: 70, width: 350 };

const docked = (height: number): Frame => part({ width: 1000, height }, { x: 452, y: 0, width: 548, height });
const floating = (height: number, suffix = ""): Frame => part({ width: SMALL_PANEL.x + SMALL_PANEL.width, height }, { ...SMALL_PANEL, y: 0, height }, suffix);

const row = (name: string): string => `[...document.querySelectorAll("[role=treeitem]")].find((e) => e.textContent.includes(${JSON.stringify(name)}))`;

async function choose(app: App, found: string): Promise<void> {
  await click(app, found);
  await Bun.sleep(MOMENT_MS);
}

/** In place of the one that was open, so its tab stands alone. */
async function changePanel(app: App, from: string, to: string): Promise<void> {
  await app.look(docked(560).window, "light");
  await choose(app, labelled("Add panel surface"));
  await choose(app, startingWith(to, "[role=menuitem], button"));
  await choose(app, labelled(`Close ${from}`));
}

const addDatabase = (app: App): Promise<unknown> =>
  app.call("database.add", { title: "teapot", type: "sqlite", host: "", port: 0, database: TEAPOT_DATABASE, user: "", password: "", ssl: false, agentAccess: "read" });

async function addRequests(app: App): Promise<void> {
  await app.call("api.create", { project: TEAPOT, name: "Kettle" });
  const root = `${TEAPOT}/Kettle`;
  for (const [index, [name, method, path]] of REQUESTS.entries()) {
    await app.call("api.createRequest", {
      root, dir: root,
      draft: {
        name, type: "http", seq: index + 1, method, url: `${KETTLE}${path}`, params: [], pathParams: [], headers: [], body: { mode: "none" }, auth: { mode: "inherit" }, variables: [],
        scripts: { before: "", after: "", tests: "" }, assertions: [], docs: "", examples: [], messages: [], socketIO: false, socketMock: {},
      },
    });
  }
}

async function shootDiff(app: App, album: Album): Promise<void> {
  await choose(app, withText("Open diff"));
  await album.takeEach("diff", [docked(560), floating(428, "-phone")]);
}

async function shootDatabase(app: App, album: Album): Promise<void> {
  await changePanel(app, "Diff", "Database");
  await choose(app, startingWith("brews", "[role=treeitem]"));
  await choose(app, labelled("Hide the explorer"));
  await album.takeEach("database", [docked(400), floating(400, "-phone")]);
}

async function shootRequest(app: App, album: Album): Promise<void> {
  await changePanel(app, "Database", "API");
  const frame = floating(460);
  await app.look(frame.window, "light");
  await choose(app, row("Kettle"));
  await choose(app, row("Ask for coffee"));
  await choose(app, withText("Send", "button"));
  await app.until(`document.body.innerText.includes("418")`, "the kettle's answer");
  await album.take("api", frame);
}

async function shootTerminal(app: App, album: Album): Promise<void> {
  // It draws with the graphics card where it can, and that is missing from a hidden window's pictures.
  await app.run(`(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return kind.startsWith("webgl") ? null : getContext.call(this, kind, ...rest); };
  })()`);
  await addTests();
  await changePanel(app, "API", "Terminal");
  const typed = `document.querySelector(".xterm-helper-textarea")`;
  await app.until(`!!${typed}`, "the terminal");
  await Bun.sleep(MOMENT_MS * 2);
  await app.run(`${typed}.focus()`);
  await app.send("Input.insertText", { text: "bun test" });
  await app.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" });
  await app.until(`document.querySelector(".xterm-rows").textContent.includes("across")`, "the tests to run");
  // Typing goes on in it, so its tab has no ring, and its own scrollbar is no part of the picture.
  await app.run(`document.head.append(Object.assign(document.createElement("style"), { textContent: ".xterm .scrollbar { display: none !important }" }))`);
  await album.take("terminal", floating(400), { ready: () => app.run(`${typed}.focus()`) });
}

async function shootGoal(app: App, album: Album): Promise<void> {
  await choose(app, labelled("Toggle right panel"));
  await type(app, GOAL);
  await sendIt(app);
  await app.until(`document.body.innerText.includes("Working toward a goal")`, "the goal");
  await Bun.sleep(MOMENT_MS * 2);
  await album.take("goal", chatOnly(SMALL_PANEL.width, 240), { ready: () => unfoldInput(app) });
}

async function shootLimits(app: App, album: Album): Promise<void> {
  const { width } = SMALL_PANEL;
  await app.look({ width, height: 760 }, "light");
  await goTo(app, "/usage");
  await choose(app, withText("Limits"));
  // oren starts every agent to ask it, and gives a silent one its time.
  await app.until(`document.body.innerText.includes("Codex")`, "the agents to say what is left", 60);
  await album.take("limits", part({ width, height: 760 }, { x: 0, y: 84, width, height: 568 }));
}

async function shootWorktree(app: App, album: Album): Promise<void> {
  await app.look({ width: 1000, height: 270 }, "light");
  await goTo(app, "/");
  await app.until(`document.body.innerText.includes("New thread")`, "a new thread");
  await Bun.sleep(MOMENT_MS);
  await type(app, "Give the kettle a second whistle, for tea");
  await choose(app, startingWith("Current", "button"));
  await album.take("worktree", part({ width: 1000, height: 270 }, { x: 49, y: 34, width: SMALL_PANEL.width, height: 236 }));
  await press(app, "Escape");
  await clearInput(app);
}

async function shoot(app: App): Promise<void> {
  const album = new Album(app, "tools");
  await app.run(`localStorage.setItem("loop:preview-panel-width", "${PANEL_WIDTH}")`);
  await play(app, [thread]);
  await Promise.all([addDatabase(app), addRequests(app)]);
  await app.look(docked(560).window, "light");
  await showSidebar(app, false);
  await hideTheRestless(app);
  await open(app, thread.id);
  for (const shootOne of [shootDiff, shootDatabase, shootRequest, shootTerminal, shootGoal, shootWorktree, shootLimits]) await shootOne(app, album);
  await album.finish();
}

export const tools: Scene = {
  threads: [thread],
  async shoot(app) {
    makeDatabase();
    const kettle = startKettle();
    try {
      await shoot(app);
    } finally {
      await kettle.stop(true);
    }
  },
};
