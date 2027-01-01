/** Everything the scripted agents know to say, whichever scene is being played. */
import { FAR_THREADS } from "./far";
import { LIST_THREADS } from "./listing";
import { filmed } from "./film";
import { filmedApp } from "./filmApp";
import { LIMIT_THREADS } from "./limit";
import { cups, PAGE_THREADS } from "./made";
import { READING_THREADS } from "./reading";
import { SPLITTING_THREADS } from "./splitting";
import type { Turn } from "./steps";
import { tools } from "./tools";
import { TEAPOT_THREADS } from "./teapot";

const threads = [...TEAPOT_THREADS, ...LIMIT_THREADS, ...READING_THREADS, ...SPLITTING_THREADS, ...LIST_THREADS, ...PAGE_THREADS, cups, tools, filmed, filmedApp, ...Object.values(FAR_THREADS).flat()];
const TURNS = new Map<string, Turn>(threads.flatMap(({ turns = [], live, answers = [] }) => [...turns, ...(live ? [live] : []), ...answers]).map((turn) => [turn.you, turn]));

/** The turn a prompt opens. oren puts its own words around the person's; theirs come last. */
export function turnFor(prompt: string): Turn | undefined {
  const asked = [...TURNS.values()].filter(({ you }) => prompt.includes(you));
  return TURNS.get(prompt) ?? asked.toSorted((a, b) => prompt.lastIndexOf(b.you) - prompt.lastIndexOf(a.you))[0];
}
