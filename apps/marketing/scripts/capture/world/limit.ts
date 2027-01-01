/** Claude's plan runs out in the middle of a sentence, and another agent carries on in the same thread. */
import type { AgentId, Step, Thread, Turn } from "./steps";

const RESETS_IN_MINUTES = 134;

/** Up to the limit. Every thread here begins like this. */
const before: readonly Turn[] = [
  {
    you: "The first cup is always cold. Can the teapot warm itself before it brews?",
    steps: [
      { read: "src/brew.ts" },
      { read: "src/kettle.ts" },
      {
        say: `Yes, and it should. A cold pot takes about eight degrees out of the first cup:

| | Cold pot | Warmed first |
| --- | --- | --- |
| Water going in | 96° | 96° |
| Tea after a minute | 84° | 92° |

A splash of hot water, a swirl, pour it out, then brew. Twenty seconds, once a day.`,
      },
    ],
  },
  {
    you: "Do it, and test it with a cold pot.",
    steps: [
      { write: "src/pot.ts", text: `/** Below this the pot steals the heat from the tea. */\nexport const WARM = 60;\n\nexport interface Pot {\n  degrees: number;\n}\n\nexport function warm(pot: Pot) {\n  if (pot.degrees < WARM) pot.degrees = 80;\n}\n` },
      { edit: "src/brew.ts", from: "export interface Brew {", to: `import { type Pot, warm } from "./pot";\n\nexport function brew(pot: Pot) {\n  warm(pot);\n}\n\nexport interface Brew {` },
      { say: "The pot gets warmed now, and only when it is cold. Next is the test. A pot at 12 degrees should come out of `warm()` at" },
      { hitsLimitFor: RESETS_IN_MINUTES },
    ],
  },
];

const test = (name: string): Step => ({
  write: "test/pot.test.ts",
  text: `import { expect, test } from "bun:test";\nimport { warm } from "../src/pot";\n\ntest("${name}", () => {\n  const pot = { degrees: 12 };\n  warm(pot);\n  expect(pot.degrees).toBe(80);\n});\n`,
});
const passes: Step = { run: "bun test", prints: "42 pass\n0 fail" };

export interface Successor {
  readonly agent: AgentId;
  /** Its name in the picker, and the model that is picked there. */
  readonly name: string;
  readonly modelName: string;
  readonly model: string;
  readonly turn: Turn;
}

export const SUCCESSORS: readonly Successor[] = [
  {
    agent: "codex-cli", name: "Codex", model: "gpt-6.1-sol", modelName: "6.1 Sol",
    turn: {
      you: "Codex, carry on from there.",
      steps: [
        { read: "src/pot.ts" },
        test("a cold pot comes out warm"),
        passes,
        {
          say: `**80 degrees** is where that sentence was going, so that is what the test asks for. A pot at 12 comes out at 80, and one that is already warm is left alone.

All 42 tests pass. Your first cup will be as hot as the second.`,
        },
      ],
    },
  },
  {
    agent: "opencode", name: "OpenCode", model: "opencode/big-pickle", modelName: "Big Pickle",
    turn: {
      you: "OpenCode, can you finish this?",
      steps: [
        { read: "src/pot.ts" },
        test("warms a cold pot"),
        passes,
        {
          say: `Finished. The sentence stopped at the number, and \`pot.ts\` knows it: **80**.

- A pot at 12 degrees comes out at 80
- A warm pot is left alone

42 tests pass. No need to wait two hours for the last one.`,
        },
      ],
    },
  },
  {
    agent: "antigravity-acp", name: "Antigravity", model: "gemini-helium", modelName: "Gemini Helium",
    turn: {
      you: "Gemini, where were we?",
      steps: [
        { read: "src/pot.ts" },
        { read: "src/brew.ts" },
        test("a pot at 12 degrees is warmed to 80"),
        passes,
        {
          say: `At the test. The pot gets warmed, and nobody had checked it yet. Now it is checked:

1. A pot at 12 degrees comes out at **80**
2. A pot above 60 is left alone

All 42 tests pass, so there is nothing left to do here but make tea.`,
        },
      ],
    },
  },
  {
    agent: "grok-build", name: "Grok Build", model: "grok-4.7", modelName: "Grok 4.7",
    turn: {
      you: "Grok, your turn. Finish the test.",
      steps: [
        { read: "src/pot.ts" },
        test("nobody drinks from a cold pot"),
        passes,
        {
          say: `Done. The missing word was **80**.

I read what Claude did, agreed with it, and wrote the one test that was left: 12 degrees in, 80 out. The whole suite passes, 42 of 42.`,
        },
      ],
    },
  },
  {
    agent: "loop", name: "loop", model: "xai/grok-4.7", modelName: "Grok 4.7",
    turn: {
      you: "loop, take it from here.",
      steps: [
        { read: "src/pot.ts" },
        test("warms the pot before the tea"),
        passes,
        {
          say: `Taken. \`warm()\` had no test, now it has one: a pot at 12 degrees comes out at **80**.

The rest of the plan was already done, and I left it as it was. 42 tests pass.`,
        },
      ],
    },
  },
];

const thread = (id: string, answers: readonly Turn[] = []): Thread => ({
  id, answers, turns: before, title: "Warm the pot first", agent: "claude-code", model: "opus", options: { mode: "acceptEdits" }, minutesAgo: 3,
});

export const limited = thread("limited");
export const continuedBy = ({ agent }: Successor): string => `limited-${agent}`;
/** One for each who can carry on, since a thread can go only one way. */
export const LIMIT_THREADS: readonly Thread[] = [limited, ...SUCCESSORS.map((successor) => thread(continuedBy(successor), [successor.turn]))];
