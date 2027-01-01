/** Two finished threads, one that reads them both, and the thread it starts. */
import type { Thread } from "./steps";
import { TEAPOT_THREADS } from "./teapot";

const lid: Thread = {
  id: "lid", title: "Design the lid", agent: "claude-code", model: "opus", minutesAgo: 14,
  turns: [{
    you: "What should the lid be able to do?",
    steps: [
      { read: "src/kettle.ts" },
      {
        say: `The lid is closed, ajar or open, and the kettle always knows which.

Only one of the three can do any harm, so the kettle stops for that one.

| Lid | What it is for | Boils |
| --- | --- | --- |
| Closed | Brewing | yes |
| Ajar | Letting the steam out | slower |
| Open | Filling | never |

Closed or ajar is a matter of taste, so that belongs in the settings.`,
      },
    ],
  }],
};

const api: Thread = {
  id: "api", title: "Kettle API", agent: "codex-cli", model: "gpt-6.1-sol", minutesAgo: 46,
  turns: [{
    you: "A page has to talk to the kettle. What is the smallest API that works?",
    steps: [
      { read: "src/routes.ts" },
      {
        say: `One address does it. You read the kettle there, and you change it there.

Every answer is the whole kettle, so a page never has to ask twice.

\`\`\`http
GET   /kettle    { "degrees": 21, "litres": 1.2 }
PATCH /kettle    { "degrees": 96 }
\`\`\``,
      },
    ],
  }],
};

const BRIEF = `Build a settings page for the teapot, in one file: public/settings.html.

From "Design the lid": the lid is closed, ajar or open, and an open lid stops the kettle.
From "Kettle API": GET /kettle reads, PATCH /kettle changes and answers with the whole kettle.`;

const PAGE = `<form id="kettle">
  <label>Water <input name="degrees" type="range" min="60" max="100"></label>
  <fieldset>
    <legend>Lid</legend>
    <label><input type="radio" name="lid" value="closed"> Closed</label>
    <label><input type="radio" name="lid" value="ajar"> Ajar</label>
    <label><input type="radio" name="lid" value="open"> Open</label>
  </fieldset>
</form>
`;

/** What is typed after the two names. */
export const ASK = "and start a thread that builds the settings page from both.";

export const settings: Thread = {
  id: "settings", title: "Settings for the teapot", agent: "claude-code", model: "opus", minutesAgo: 2,
  answers: [
    {
      you: ASK,
      steps: [
        // Time for the scene to name the thread, before the brief says who it is from.
        { waits: 2_000 },
        { oren: "thread_read", with: { thread_id: "lid", last: 10 } },
        { oren: "thread_read", with: { thread_id: "api", last: 10 } },
        { say: "They fit together: the lid thread says what can be set, the API thread says how. One thing neither of them decided is what happens when you open the lid of a boiling kettle, so I put the safe answer in the brief." },
        { oren: "thread_start", with: { title: "Build the settings page", agent: "codex-cli", model: "gpt-6.1-sol", prompt: BRIEF } },
        { say: "Codex is building it, with both decisions in its brief. I'll hear from it when the page is ready." },
      ],
    },
    {
      you: BRIEF,
      steps: [
        { read: "src/routes.ts" },
        { write: "public/settings.html", text: PAGE },
        { edit: "src/routes.ts", from: '  "/health"', to: '  "/settings": () => new Response(Bun.file("public/settings.html")),\n  "/health"' },
        {
          say: `The page is up at \`/settings\`:

- **Water**, a slider from 60 to 100 degrees
- **Lid**, closed, ajar or open. Opening it stops the kettle, and the page says so

It reads and writes \`/kettle\`, nothing else. I'm trying it against a real kettle now.`,
        },
        { busyWith: "bun test test/settings.test.ts" },
      ],
    },
  ],
};

/** The rest of the list, not opened here. */
const others = TEAPOT_THREADS.filter(({ id }) => id !== lid.id && id !== api.id).map(({ id, title, agent, model, minutesAgo }): Thread => ({ id, title, agent, model, minutesAgo: minutesAgo + 400 }));

export const READING_THREADS: readonly Thread[] = [settings, lid, api, ...others];
