/** How tall a page's frame is: what the page says, held still for a page that chases its own frame. */
import { clampPageHeight } from "@oren/genui/page";

import { LRUCache } from "~/lib/lruCache";

/** Growing this often in a row without the frame changing width is a page sized by its frame. */
const MAX_GROWTHS = 24;
/** Growths further apart than this are the page's own doing: a list being added to, a section opened. */
const CHASE_MS = 400;

/** Turns the heights a page reports into the ones to give its frame. */
export function heightFollower(now: () => number = () => performance.now()): (height: number, width: number) => number {
  let shown = 0;
  let lastWidth = 0;
  let lastAt = -Infinity;
  let growths = 0;
  return (reported, width) => {
    const height = clampPageHeight(reported);
    const at = now();
    const chasing = width === lastWidth && height > shown && at - lastAt < CHASE_MS;
    growths = chasing ? growths + 1 : 0;
    lastWidth = width;
    lastAt = at;
    if (growths < MAX_GROWTHS) shown = height;
    else growths = MAX_GROWTHS;
    return shown;
  };
}

/** Before a page has said how tall it is. */
const FIRST_HEIGHT = 240;
const KEPT_HEIGHTS = 300;

/**
 * The timeline unmounts rows out of view: without the height a page had, the
 * thread would jump each time one scrolled back in.
 */
const heights = new LRUCache<number>(KEPT_HEIGHTS, Number.POSITIVE_INFINITY);

export function lastPageHeight(path: string): number {
  return heights.get(path) ?? FIRST_HEIGHT;
}

export function keepPageHeight(path: string, height: number): void {
  heights.set(path, height, 1);
}
