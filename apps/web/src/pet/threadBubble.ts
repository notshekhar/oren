/** What the pet says about your threads: a small bubble over its head that goes where it goes. The engine knows no threads; for a pet they are something that keeps you busy, or news. */
import { HEAD, type At, type Mood, type News, type Pet, type PetLife, type PetScreen, UP, add, clamp } from "pet-engine";
import type { PageExtra } from "pet-engine/desktop/page";

import "./threadBubble.css";

import { type Line, Lines } from "./lines";
import type { PetNews, PetThreads, ThreadMessage } from "./threads";

/** What a pet makes of them. */
const MOODS: Record<PetThreads["mood"], Mood> = { idle: "free", working: "busy", needsYou: "calling" };
const NEWS: Record<PetNews["news"], News> = { done: "good", failed: "bad" };

/** It shows a change in full for this long, in ms, and then only that something is going on. */
const UNFOLDED_FOR = 6000;
/** This many cm over the middle of a cat's head: over its ears, and the small things it says itself. */
const OVER_HEAD = 21;
/** At the top of the screen there is no room for it there, and it goes this many cm below. */
const UNDER_HEAD = 34;
/** From the edges of its screen, in points. */
const MARGIN = 8;

export class ThreadBubble implements PageExtra {
  /** The page keeps it on the screen that the first pet is on. */
  readonly element = document.createElement("div");
  readonly #label = document.createElement("b");
  readonly #title = document.createElement("span");
  readonly #lines = new Lines();
  readonly #openThread: (sessionId: string) => void;
  #shown: Line | null = null;
  #foldsAt = 0;
  /** Where it is on the page, in points. */
  #place = { x: 0, y: 0, width: 0, height: 0 };

  constructor(openThread: (sessionId: string) => void) {
    this.#openThread = openThread;
    this.element.id = "bubble";
    this.element.append(document.createElement("i"), this.#label, this.#title);
  }

  hear(message: unknown, life: PetLife | null): void {
    const told = message as ThreadMessage;
    if (told.kind === "threads") {
      this.#lines.tellThreads(told.threads);
      life?.tell({ kind: "mood", mood: MOODS[told.threads.mood] });
    } else {
      this.#lines.tellNews(told.news, performance.now());
      life?.tell({ kind: "news", news: NEWS[told.news.news] });
    }
  }

  /** Only the first one has something to tell. */
  click(pet: Pet | null, life: PetLife): boolean {
    const sessionId = !pet || pet === life.pet ? this.#shown?.sessionId : undefined;
    if (!sessionId) return false;
    this.#lines.hush();
    this.#openThread(sessionId);
    return true;
  }

  /** `isAsked`: the pointer is on the pet. */
  update(life: PetLife, screen: PetScreen, isAsked: boolean): void {
    const now = performance.now();
    const line = this.#lines.at(now);
    if (line !== this.#shown) {
      this.#shown = line;
      this.#foldsAt = now + UNFOLDED_FOR;
      if (line) this.#write(line);
    }
    this.element.dataset["shown"] = String(line !== null);
    // What waits for the person stays in full.
    this.element.dataset["folded"] = String(line?.look === "working" && now > this.#foldsAt && !isAsked);
    if (line) this.#follow(life, screen);
  }

  #write({ look, label, title }: Line): void {
    this.element.dataset["look"] = look;
    this.#label.textContent = label;
    this.#title.textContent = title;
  }

  #follow(life: PetLife, screen: PetScreen): void {
    const head = life.pet.joints[HEAD]!;
    const [x, over] = life.onPage(add(head, UP, OVER_HEAD * life.pet.size));
    const [, under] = life.onPage(add(head, UP, -UNDER_HEAD * life.pet.size));
    const { offsetWidth: across, offsetHeight: tall } = this.element;
    const left = clamp(x - across / 2, screen.x + MARGIN, Math.max(screen.x + MARGIN, screen.x + screen.width - across - MARGIN));
    const isUnder = over - tall < screen.y + MARGIN;
    this.#place = { x: left, y: isUnder ? under : over - tall, width: across, height: tall };
    this.element.dataset["under"] = String(isUnder);
    this.element.style.transform = `translate(${left}px, ${this.#place.y}px)`;
    this.element.style.setProperty("--tip", `${x - left}px`);
  }

  isAt([x, y]: At): boolean {
    const { x: left, y: top, width, height } = this.#place;
    return this.#shown !== null && x >= left && x <= left + width && y >= top && y <= top + height;
  }
}
