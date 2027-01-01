/** The two threads that are busy or news beside the first one. */
import type { Thread } from "./steps";

export const coffee: Thread = {
  id: "coffee",
  title: "Return 418 for coffee",
  agent: "claude-code",
  model: "sonnet",
  options: { mode: "acceptEdits" },
  minutesAgo: 12,
  turns: [
    {
      you: "What does /coffee do right now?",
      steps: [
        { read: "src/routes.ts" },
        { run: "curl -si localhost:4180/coffee | head -1", prints: "HTTP/1.1 200 OK" },
        {
          say: `It says there is no coffee, and calls that a success:

\`\`\`ts
"/coffee": () =>
  new Response("Coffee is not available", { status: 200 }),
\`\`\`

Anything that only looks at the status thinks it got a cup. Two honest answers:

- **404** says there is nothing here
- **418** says there is, but it is a teapot`,
        },
      ],
    },
  ],
  live: {
    you: "The second one. That number was made for us.",
    steps: [
      { edit: "src/routes.ts", from: '"Coffee is not available", { status: 200 }', to: '"I\'m a teapot. The kettle is at /brews.", { status: 418 }' },
      { run: "curl -si localhost:4180/coffee | head -1", prints: "HTTP/1.1 418 I'm a teapot" },
      { say: "/coffee now answers 418 I'm a teapot, with a kind word and a link to the kettle. The test that wanted a 200 now asks for tea." },
    ],
  },
};

export const boil: Thread = {
  id: "boil",
  title: "Measure the boil curve",
  agent: "codex-cli",
  model: "gpt-6.1-sol",
  minutesAgo: 7,
  turns: [
    {
      you: "The readme should say how long the water takes. Do we know?",
      steps: [
        { read: "README.md" },
        { read: "src/kettle.ts" },
        {
          say: `Only on paper. From 20 degrees, with a 2,000 watt kettle that loses no heat:

| Water | Time to boil |
| --- | --- |
| Half a litre | 1:24 |
| One litre | 2:47 |
| 1.7 litres, full | 4:45 |

A real kettle is slower, because it warms the kitchen too. I can measure ours and put that in the readme.`,
        },
      ],
    },
  ],
  live: {
    you: "Measure it. One litre from cold, ten times.",
    steps: [
      {
        write: "bench/boil.ts",
        text: `import { isBoiling } from "../src/kettle";
import { fill } from "./tap";

const runs = Number(process.argv.at(-1));
for (let run = 1; run <= runs; run++) {
  const kettle = await fill({ litres: 1 });
  const start = performance.now();
  while (!isBoiling(kettle)) await Bun.sleep(100);
  console.log(run, Math.round((performance.now() - start) / 1000));
}
`,
      },
      { say: "I wrote a small bench that fills the kettle, waits for the boil and notes the seconds. Ten litres will take about half an hour, so I'll keep this going while you do something else." },
      { busyWith: "bun bench/boil.ts --runs 10" },
    ],
  },
};
