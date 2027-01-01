/** One thread for each of the other agents: the ones the marks on the first screen open. */
import { days, type Thread } from "./steps";

const steep: Thread = {
  id: "steep",
  title: "Rename duration to steep",
  agent: "codex-cli",
  before: ["claude-code"],
  model: "gpt-6.1-sol",
  minutesAgo: days(1) + 40,
  turns: [
    {
      you: "Nobody says duration about tea. Call it steep, everywhere, and keep the old name working for a while.",
      steps: [
        { search: "duration", finds: "src/brew.ts:4\nsrc/brew.ts:8\nsrc/brew.ts:9\nsrc/brew.ts:10\nsrc/brew.ts:11" },
        { read: "src/brew.ts" },
        { edit: "src/brew.ts", from: "  duration: number;", to: "  /** Seconds in the water. */\n  steep: number;" },
        { edit: "src/brew.ts", from: 'degrees: 80, duration: 120', to: 'degrees: 80, steep: 120' },
        { edit: "src/brew.ts", from: 'degrees: 96, duration: 240', to: 'degrees: 96, steep: 240' },
        { edit: "src/brew.ts", from: 'degrees: 90, duration: 180', to: 'degrees: 90, steep: 180' },
        { edit: "src/brew.ts", from: 'degrees: 75, duration: 150', to: 'degrees: 75, steep: 150' },
        { run: "bun test", prints: "39 pass\n0 fail" },
        {
          say: `Renamed in the type and in all four brews. The tests pass.

For the old name, \`/brews\` can send both until 3.0:

\`\`\`json
{ "tea": "oolong", "degrees": 90, "steep": 180, "duration": 180 }
\`\`\`

Do you want that, or a clean break?`,
        },
      ],
    },
    {
      you: "Send both. Note it in the readme so nobody is surprised.",
      steps: [
        { edit: "src/routes.ts", from: "Response.json(BREWS)", to: "Response.json(BREWS.map((brew) => ({ ...brew, duration: brew.steep })))" },
        { edit: "README.md", from: "it whistles.\n", to: "it whistles.\n\n`duration` is called `steep` since 2.0. `/brews` sends both until 3.0.\n" },
        { run: "curl -s localhost:4180/brews | head -c 90", prints: '[{"tea":"green","degrees":80,"steep":120,"duration":120},' },
        {
          say: `Done, and I asked the running server to be sure:

- \`/brews\` sends \`steep\` and \`duration\`, always the same number
- The readme says when the old name goes
- Nothing else in the project reads \`duration\` any more`,
        },
      ],
    },
  ],
};

const drift: Thread = {
  id: "drift",
  title: "Timer runs late after sleep",
  agent: "opencode",
  before: ["claude-code"],
  model: "opencode/big-pickle",
  minutesAgo: 24,
  turns: [
    {
      you: "My tea was four minutes late. The laptop had been asleep. Is that us?",
      steps: [
        { read: "src/timer.ts" },
        { search: "setInterval", finds: "src/timer.ts:10" },
        {
          say: `Yes, that is us. The timer counts ticks, and a sleeping laptop doesn't tick:

\`\`\`ts
const tick = setInterval(() => {
  this.left -= 1; // one tick, however long it really took
}, 1000);
\`\`\`

Close the lid for four minutes and the tea is four minutes late. It should look at the clock instead and work out what is left.`,
        },
      ],
    },
  ],
  live: {
    you: "Then use the clock. But check it was really asleep, I don't want to fix the wrong thing.",
    steps: [
      { say: "Good idea. Your Mac keeps a log of when it slept. I'd like to compare that with the brew that came out late." },
      { mayI: 'pmset -g log | grep -E "Sleep|Wake" | tail -20' },
    ],
  },
};

const brown: Thread = {
  id: "brown",
  title: "Find a nicer brown",
  agent: "antigravity-acp",
  model: "gemini-helium",
  minutesAgo: 130,
  turns: [
    {
      you: "The brown looks like a cardboard box. Can you find one that looks like clay?",
      steps: [
        { read: "src/theme.css" },
        { search: "--clay", finds: "src/theme.css:2" },
        {
          say: `Cardboard is yellow. Clay is redder and darker. Three that work on the glaze:

| Name | Colour | Contrast on glaze |
| --- | --- | --- |
| Terracotta | \`#a14a2f\` | 5.7 |
| Old teapot | \`#7a3b2a\` | 8.1 |
| Wet clay | \`#5e3023\` | 10.5 |

**Old teapot** is my pick. It stays readable in small text, and it still looks warm.`,
        },
      ],
    },
    {
      you: "Old teapot. Obviously.",
      steps: [
        { edit: "src/theme.css", from: "#8b5a2b", to: "#7a3b2a" },
        { run: "bun run build", prints: "Bundled 9 modules in 12ms" },
        {
          say: `It's in, one line:

\`\`\`css
--clay: #7a3b2a;
\`\`\`

The steam colour looks a little cold next to it now. If you like, I can warm that up as well, or we leave it until somebody complains.`,
        },
      ],
    },
  ],
};

const leaves: Thread = {
  id: "leaves",
  title: "Read the tea leaves",
  agent: "grok-build",
  model: "grok-4.7",
  minutesAgo: days(3),
  turns: [
    {
      you: "What do people really brew? There is a month of logs.",
      steps: [
        { run: "ls -lh logs | tail -3", prints: "-rw-r--r--  4.1M  access.log" },
        { run: "awk '{print $7}' logs/access.log | sort | uniq -c | sort -rn | head", prints: "18211 /brew/black\n9120 /brew/green\n6044 /coffee\n2210 /brew/oolong\n388 /brew/white" },
        {
          say: `Mostly black tea, and a lot of wishful thinking:

| What they asked for | Times | Share |
| --- | --- | --- |
| Black | 18,211 | 51% |
| Green | 9,120 | 25% |
| **Coffee** | 6,044 | 17% |
| Oolong | 2,210 | 6% |
| White | 388 | 1% |

One in six asks a teapot for coffee.`,
        },
      ],
    },
    {
      you: "When do they ask for coffee?",
      steps: [
        { run: "grep /coffee logs/access.log | cut -d: -f2 | sort | uniq -c", prints: "2411 08\n1530 09\n802 14" },
        {
          say: `Between eight and ten in the morning, and again just after lunch.

1. **08:00 to 10:00** is two thirds of them
2. **14:00** is a small second wave
3. After 16:00 nearly everybody asks for tea

So the \`418\` matters most in the morning. I'd make that answer a kind one.`,
        },
      ],
    },
  ],
};

const cosy: Thread = {
  id: "cosy",
  title: "Dark mode, also known as a cosy",
  agent: "loop",
  model: "xai/grok-4.7",
  minutesAgo: days(5),
  turns: [
    {
      you: "Add a dark mode. Follow the system, no switch.",
      steps: [
        { read: "src/theme.css" },
        { edit: "src/theme.css", from: "  --steam: #d9d4cc;\n}\n", to: "  --steam: #d9d4cc;\n}\n\n@media (prefers-color-scheme: dark) {\n  :root {\n    --glaze: #1d1612;\n    --steam: #4a4039;\n  }\n}\n" },
        { run: "bun run build", prints: "Bundled 9 modules in 11ms" },
        {
          say: `The teapot has a cosy now. It follows the system:

\`\`\`css
@media (prefers-color-scheme: dark) {
  :root {
    --glaze: #1d1612;
    --steam: #4a4039;
  }
}
\`\`\`

Only the glaze and the steam change. The clay stays, or it would be a different teapot.`,
        },
      ],
    },
    {
      you: "Is the clay still readable on the dark glaze?",
      steps: [
        { run: "bunx contrast 8b5a2b 1d1612", prints: "3.1" },
        {
          say: `As a shape, yes. As text, no: it has a contrast of 3.1, and small text needs 4.5.

- **Buttons and the logo** are fine as they are
- **The two links in the footer** should use the steam colour at night

That is a two line change. Shall I?`,
        },
      ],
    },
  ],
};

export const oneForEachAgent: readonly Thread[] = [steep, drift, brown, leaves, cosy];
