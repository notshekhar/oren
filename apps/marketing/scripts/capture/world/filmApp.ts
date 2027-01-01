/** What is said in the film of the app: the agent makes one, and then uses it. */
import { app, chart, server } from "./made";
import type { Thread, Turn } from "./steps";

/** Draws again when the agent has written something down. */
const page = app.replace("<!-- chart -->", () => chart).replace("  show();\n</script>", () => "  oren.onChange(show);\n  show();\n</script>");

export const makes: Turn = {
  you: "Make me a small app to count my tea. Six cups a day at most.",
  steps: [
    { oren: "app_save", with: { name: "Cups", about: "Counts your tea", icon: "cup", color: "blue", files: { "server.ts": server, "page/index.html": page }, try: [{ action: "set_cups", input: { day: "2026-01-01", cups: 3 } }] } },
    { say: "Here is Cups. Tap a cup when you drink one, or just tell me." },
  ],
};

export const uses: Turn = {
  you: "I had three cups this morning.",
  steps: [{ waits: 500 }, { usesApp: "set_cups", today: { cups: 3 } }, { say: "Written down. Halfway there." }],
};

export const filmedApp: Thread = { id: "filmed-app", title: "How much tea is too much?", agent: "claude-code", model: "opus", options: { mode: "acceptEdits" }, minutesAgo: 1, answers: [makes, uses] };
