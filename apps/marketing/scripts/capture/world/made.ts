/** Two things an agent makes that aren't text: a page inside the chat, and a small app beside it. */
import { join } from "node:path";
import type { Thread, Turn } from "./steps";

const read = (path: string): Promise<string> => Bun.file(join(import.meta.dir, "../made", path)).text();
export const [page, server, app, chart] = await Promise.all(["build.html", "cups/server.ts", "cups/page.html", "cups/chart.html"].map(read)) as [string, string, string, string];

/** What each button on the page does, and the answer it gets. */
export const REMEDIES = ["Keep the glaze", "Check types on the side", "Both"] as const;

const ANSWERS: Readonly<Record<(typeof REMEDIES)[number], string>> = {
  "Keep the glaze": "The glaze is kept between builds now, and painted again only when its picture changes. The next build took **1:52**, down from 4:12.",
  "Check types on the side": "Types are checked beside the build now, so nobody waits for them. The next build took **3:24**, down from 4:12. The glaze is still the slow part.",
  "Both": "Both are in. The glaze is kept between builds, and types are checked on the side. The next build took **1:04**, down from 4:12.",
};

const KEEP = '  cache: ["glaze"],\n';
const ASIDE = '  beside: ["types"],\n';
const CONFIGS: Readonly<Record<(typeof REMEDIES)[number], string>> = {
  "Keep the glaze": `export default {\n${KEEP}};\n`,
  "Check types on the side": `export default {\n${ASIDE}};\n`,
  "Both": `export default {\n${KEEP}${ASIDE}};\n`,
};

const build: Turn = {
  you: "Why does the build take four minutes?",
  steps: [
    { run: "bun run build --timing", prints: "glaze 141s\ntypes 48s\nbundle 31s\ntests 22s\nupload 10s" },
    { say: "More than half of it is one step:" },
    { oren: "html_render", with: { title: "Where the build time goes", html: page } },
  ],
};

const replies: readonly Turn[] = REMEDIES.map((remedy) => ({
  you: `"${remedy}"`,
  steps: [
    { write: "build.config.ts", text: CONFIGS[remedy] },
    { run: "bun run build --timing", prints: "done" },
    { say: ANSWERS[remedy] },
  ],
}));

const buildThread = (id: string): Thread => ({ id, title: "Why is the build slow?", agent: "claude-code", model: "opus", options: { mode: "acceptEdits" }, minutesAgo: 4, turns: [build], answers: replies });

/** One to look at and one for each answer, since a thread can go only one way. */
export const askedPage = buildThread("build");
export const answeredWith = (index: number): string => `build-${index}`;
export const PAGE_THREADS: readonly Thread[] = [askedPage, ...REMEDIES.map((_, index) => buildThread(answeredWith(index)))];

export const cups: Thread = {
  id: "cups", title: "How much tea is too much?", agent: "claude-code", model: "opus", minutesAgo: 2,
  turns: [{
    you: "I lose count of my tea. Make me something small to keep track, six cups a day at most.",
    steps: [
      { oren: "app_guide", with: {} },
      { oren: "app_save", with: { name: "Cups", about: "Counts your tea", icon: "cup", color: "blue", files: { "server.ts": server, "page/index.html": app }, try: [{ action: "set_cups", input: { day: "2026-01-01", cups: 3 } }, { action: "days", input: {} }] } },
      { say: "Here is Cups. Tap the cup you're at, and it remembers. It stops at six, like you asked. I won't tell anyone about the seventh." },
    ],
  }, {
    you: "Can it show the whole week?",
    steps: [
      { changesApp: { "page/index.html": app.replace("<!-- chart -->", () => chart) } },
      { say: "The week is under today now. Your cups are where you left them." },
    ],
  }],
};
