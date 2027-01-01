/** One agent hands out three jobs. One is done, two have a question. */
import type { Thread, Turn } from "./steps";

const NIGHT = "The whistle wakes people up. Between ten and seven it should hum. Change src/whistle.ts and test it.";
const NOTES = "Write the release notes for 2.1 in NOTES.md, from the changelog and the commits since 2.0. Ask about the tone if you aren't sure.";
const LINUX = "Run the whole test suite on Linux, in a container, and report what is different there.";

const answers: readonly Turn[] = [
  {
    you: NIGHT,
    steps: [
      { read: "src/whistle.ts" },
      { edit: "src/whistle.ts", from: "  kettle.bell.ring();", to: "  if (isNight(new Date())) return kettle.bell.hum();\n  kettle.bell.ring();" },
      { edit: "src/bell.ts", from: "  ring(): void;", to: "  ring(): void;\n  /** Quieter, for the night. */\n  hum(): void;" },
      { run: "bun test", prints: "44 pass\n0 fail" },
      { say: "The kettle hums between ten and seven, and whistles by day. All 44 tests pass." },
    ],
  },
  {
    you: NOTES,
    steps: [
      { read: "CHANGELOG.md" },
      { run: "git log --oneline v2.0.0..HEAD", prints: "9ac41e2 Hum at night\n51b07d0 Warm the pot first" },
      { ask: "How should the release notes sound?", choices: [["Plain", "What changed, and nothing else"], ["Cheerful", "Like somebody who likes tea"], ["As a haiku", "Seventeen syllables, one release"]] },
      { write: "NOTES.md", text: "# 2.1\n\nHums at night. Warms the pot first.\n" },
      { say: "The notes are in NOTES.md, in the tone you picked." },
    ],
  },
  {
    you: LINUX,
    steps: [
      { read: "package.json" },
      { mayI: 'docker run --rm -v "$PWD":/teapot oven/bun:alpine bun test' },
      { say: "All 44 tests pass on Linux as well. Nothing is different there, not even the whistle." },
    ],
  },
  { you: 'Subthread "Hum at night"', steps: [{ say: "The night whistle is in." }] },
  { you: 'Subthread "Write the release notes"', steps: [{ say: "The notes are written, and I read them twice." }] },
  { you: 'Subthread "Try it on Linux"', steps: [{ say: "It boils on Linux too." }] },
];

const turn: Turn = {
  you: "Three jobs for 2.1: let it hum at night, write the release notes, and try it on Linux. Hand them out.",
  steps: [
    { say: "Each one goes to whoever is best at it." },
    { oren: "thread_start", with: { title: "Hum at night", agent: "codex-cli", model: "gpt-6.1-sol", prompt: NIGHT } },
    { oren: "thread_start", with: { title: "Write the release notes", agent: "antigravity-acp", model: "gemini-helium", prompt: NOTES } },
    { oren: "thread_start", with: { title: "Try it on Linux", agent: "grok-build", model: "grok-4.7", prompt: LINUX } },
    { say: "All three are at it, side by side. Their answers land here, and so do their questions." },
  ],
};

const parent = (id: string): Thread => ({ id, title: "Teapot 2.1", agent: "claude-code", model: "opus", options: { mode: "acceptEdits" }, minutesAgo: 1, turns: [turn], answers });

/** The same day twice, because the two questions can be answered in either order. */
export const notesFirst = parent("notes-first");
export const linuxFirst = parent("linux-first");
export const SPLITTING_THREADS: readonly Thread[] = [notesFirst, linuxFirst];
