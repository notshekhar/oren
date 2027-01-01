/** One thread with something for each of the panels beside it. */
import type { Thread } from "./steps";

export const GOAL = "/goal All tests pass on Linux too.";

export const tools: Thread = {
  id: "tools", title: "Keep the tea warm", agent: "claude-code", model: "opus", options: { mode: "acceptEdits" }, minutesAgo: 3,
  turns: [{
    you: "Tea goes cold while I'm in a call. Can the teapot keep it warm?",
    steps: [
      { read: "src/kettle.ts" },
      { read: "src/routes.ts" },
      {
        edit: "src/kettle.ts",
        from: "export const isBoiling = (kettle: Kettle) => kettle.degrees >= 100;",
        to: `/** Warm enough to drink, too cool to burn. */
export const DRINKABLE = 65;

export const isBoiling = (kettle: Kettle) => kettle.degrees >= 100;

export function keepWarm(kettle: Kettle) {
  if (kettle.degrees < DRINKABLE) kettle.degrees += 1;
}`,
      },
      { edit: "src/routes.ts", from: '  "/coffee"', to: '  "/keep-warm": () => new Response("Take your time."),\n  "/coffee"' },
      { edit: "src/theme.css", from: "  --clay: #8b5a2b;", to: "  --clay: #7a3b2a;" },
      { run: "bun test", prints: "43 pass\n0 fail" },
      { say: "It holds 65 degrees until somebody pours. `/keep-warm` turns that on, and it answers \"Take your time.\"" },
    ],
  }],
  answers: [{ you: "All tests pass on Linux too.", steps: [{ run: "bun test", prints: "43 pass\n0 fail" }, { say: "They pass here. Linux is next." }, { busyWith: "docker run --rm teapot bun test" }] }],
};
