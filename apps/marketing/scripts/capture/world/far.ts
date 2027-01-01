/** What goes on at the other computers. */
import type { Thread } from "./steps";
import { days } from "./steps";

const soak: Thread = {
  id: "soak", title: "Boil it a thousand times", agent: "codex-cli", model: "gpt-6.1-sol", minutesAgo: 9,
  turns: [{
    you: "Boil the kettle a thousand times overnight. I want to know what breaks first.",
    steps: [
      { read: "src/kettle.ts" },
      { write: "bench/soak.ts", text: "for (let boil = 1; boil <= 1000; boil++) await boilOnce(boil);\n" },
      {
        say: `It has been at it since midnight:

| | Boils | Trouble |
| --- | --- | --- |
| Kettle | 612 | none |
| Lid | 612 | squeaks since 480 |
| Whistle | 612 | a little flat |

Nothing has broken. The lid would like some oil.`,
      },
    ],
  }],
  live: {
    you: "Keep going to a thousand, and write down when the whistle changes.",
    steps: [{ say: "Going on from 613. I note the whistle's pitch at every boil now, so we'll see exactly when it drops." }, { busyWith: "bun bench/soak.ts --from 613" }],
  },
};

const linuxBox: readonly Thread[] = [
  soak,
  { id: "nightly", title: "Nightly build for arm64", agent: "claude-code", model: "opus", minutesAgo: 46 },
  { id: "logs", title: "Sweep up the old logs", agent: "opencode", model: "opencode/big-pickle", minutesAgo: 200 },
  { id: "cert", title: "Renew the certificate", agent: "claude-code", model: "opus", minutesAgo: days(1) + 60 },
  { id: "disk", title: "Who ate the disk?", agent: "grok-build", model: "grok-4.7", minutesAgo: days(3) },
];

const atticPi: readonly Thread[] = [
  { id: "watering", title: "Water the plants at six", agent: "claude-code", model: "opus", minutesAgo: days(1) + 30 },
  { id: "sensor", title: "Is the attic damp?", agent: "codex-cli", model: "gpt-6.1-sol", minutesAgo: days(2) },
  { id: "radio", title: "Tune the kitchen radio", agent: "loop", model: "xai/grok-4.7", minutesAgo: days(5) },
];

/** By the computer's name. */
export const FAR_THREADS: Readonly<Record<string, readonly Thread[]>> = { "linux-box": linuxBox, "attic-pi": atticPi };
