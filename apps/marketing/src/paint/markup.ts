/** A painting as markup: finished, and there without any script. */
import { html } from "../html";
import { type Dab, type Painting, TONES } from "./brush";
import { PAINTINGS, type PaintingName } from "./paintings";
import type { Wanted } from "./wanted";

/** One path per tone, a run of pixels at a time. */
function pathOf(dabs: readonly Dab[]): string {
  const rows = Map.groupBy(dabs, ({ y }) => y);
  return [...rows].map(([y, row]) => {
    const places = new Set(row.map(({ x }) => x));
    const starts = [...places].filter((x) => !places.has(x - 1));
    return starts.map((start) => {
      let end = start;
      while (places.has(end)) end += 1;
      return `M${start} ${y}h${end - start}v1h${start - end}z`;
    }).join("");
  }).join("");
}

export const paintingSvg = ({ width, height, dabs }: Painting, className = ""): string => html`<svg ${className && html`class="${className}"`} viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges" aria-hidden="true">${TONES.map((colour, tone) => html`<path fill="${colour}" d="${pathOf(dabs.filter((dab) => dab.tone === tone))}"/>`)}</svg>`;

export function paintingPlace(name: PaintingName, wanted: Wanted): string {
  const { width, height, dabs } = PAINTINGS[name];
  return html`<div class="painting" data-painting="${name}" style="--across:${width};--down:${height}" aria-hidden="true">${paintingSvg({ width, height, dabs: dabs.filter(({ part }) => part in wanted) })}</div>`;
}
