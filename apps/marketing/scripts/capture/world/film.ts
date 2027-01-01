/** What is said in the film of the limit: short enough to read while it plays. */
import type { Thread, Turn } from "./steps";

const RESETS_IN_MINUTES = 134;

const before: Turn = {
  you: "Why is the first cup always cold?",
  steps: [{ read: "src/brew.ts" }, { say: "The pot is. It takes about eight degrees out of the first cup." }],
};

export const asked: Turn = {
  you: "Warm the pot first, and test it.",
  steps: [
    { write: "src/pot.ts", text: `/** Below this the pot steals the heat from the tea. */\nexport const WARM = 60;\n\nexport interface Pot {\n  degrees: number;\n}\n\nexport function warm(pot: Pot) {\n  if (pot.degrees < WARM) pot.degrees = 80;\n}\n` },
    { edit: "src/brew.ts", from: "export interface Brew {", to: `import { type Pot, warm } from "./pot";\n\nexport function brew(pot: Pot) {\n  warm(pot);\n}\n\nexport interface Brew {` },
    { tells: "The pot is warmed first now. A pot at 12 degrees should come out at" },
    { hitsLimitFor: RESETS_IN_MINUTES },
  ],
};

export const continued: Turn = {
  you: "Codex, finish that sentence.",
  steps: [
    { read: "src/pot.ts" },
    { write: "test/pot.test.ts", text: `import { expect, test } from "bun:test";\nimport { warm } from "../src/pot";\n\ntest("a cold pot comes out warm", () => {\n  const pot = { degrees: 12 };\n  warm(pot);\n  expect(pot.degrees).toBe(80);\n});\n` },
    { run: "bun test", prints: "42 pass\n0 fail" },
    { waits: 700 },
    { tells: "**80 degrees.** The test is written, and all 42 pass." },
  ],
};

export const filmed: Thread = {
  id: "filmed", title: "Warm the pot first", agent: "claude-code", model: "opus", options: { mode: "acceptEdits" }, minutesAgo: 3,
  turns: [before], answers: [asked, continued],
};
