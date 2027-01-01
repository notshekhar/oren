import type { Demo, Parts, Running } from "../shots/demo";
import { morph } from "./morph";
import { whenSeen } from "./seen";

type PartName = keyof Parts;

const partsOf = (root: HTMLElement): Map<PartName, HTMLElement> =>
  new Map([...root.querySelectorAll<HTMLElement>("[data-part]")].map((element) => [element.dataset.part as PartName, element]));

/** Hears the clicks on `data-do="action:value"`. */
function onAction(root: HTMLElement, act: (action: string, value: string) => void): void {
  root.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-do]") : null;
    if (!target) return;
    const [action = "", value = ""] = (target.dataset.do ?? "").split(":");
    act(action, value);
  });
}

/** Wires one demo, already on the page as markup, to its behaviour. `onChange`: for what it moves outside its own parts. */
export function runDemo<State>(demo: Demo<State>, onChange?: (state: State) => void): void {
  const root = document.querySelector<HTMLElement>(`[data-demo="${demo.name}"]`);
  if (!root) return;
  const elements = partsOf(root);
  const waiting = new Set<number>();
  let state = demo.initial;
  let drawn = demo.view(state);

  const draw = () => {
    const next = demo.view(state);
    for (const [name, element] of elements) if (next[name] !== drawn[name]) morph(element, next[name] ?? "");
    drawn = next;
  };

  const running: Running<State> = {
    get state() {
      return state;
    },
    set(change) {
      state = { ...state, ...change };
      draw();
      onChange?.(state);
    },
    after(milliseconds, step) {
      const timer = window.setTimeout(() => {
        waiting.delete(timer);
        step();
      }, milliseconds);
      waiting.add(timer);
    },
    stop() {
      waiting.forEach((timer) => window.clearTimeout(timer));
      waiting.clear();
    },
  };

  onAction(root, (action, value) => demo.act?.(running, action, value));
  if (demo.begin) whenSeen(root, () => demo.begin?.(running));
}
