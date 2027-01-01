/** Pictures of the real app (scripts/capture), with buttons over the parts of them that work here. */
import { html } from "../html";

interface Size {
  readonly width: number;
  readonly height: number;
}
interface Box extends Size {
  readonly x: number;
  readonly y: number;
}

/** What the capture knows about a picture. */
interface Picture {
  readonly size: Size;
  /** A whole window, so macOS draws its three buttons over it. */
  readonly isWindow: boolean;
  /** Where things are in it, by name. */
  readonly spots?: Readonly<Partial<Record<string, Box>>>;
}
/** By name. A phone's own picture, not the big one made small, has the same name and `-phone`. A picture that fits both has no other. */
export type Album = Readonly<Record<string, Picture>>;

/** What a named place in the picture does when it is pressed. */
export interface Press {
  readonly label: string;
  /** For `data-do`. */
  readonly does: string;
  readonly isPressed?: boolean;
}

interface Shot {
  readonly section: string;
  readonly album: Album;
  readonly name: string;
  /** Where the big picture has its own name: a phone's shows less, so one of them can stand for several. */
  readonly wideName?: string;
  readonly alt: string;
  /** By the spot's name. Those the picture doesn't have are left out. */
  readonly presses?: Readonly<Record<string, Press>>;
  /** On the first screen, so it is fetched at once. */
  readonly isFirst?: boolean;
  /** The widest page, in pixels, that gets a phone's picture. More than a phone's only fits a picture without buttons: the styles move those at a phone's width. */
  readonly narrowUpTo?: number;
}

/** As in the styles. */
const PHONE_UP_TO = 699;
const DARK = "(prefers-color-scheme: dark)";

const measures = ({ width, height }: Size): string => `width="${width}" height="${height}"`;
const percent = (part: number, whole: number): string => `${((100 * part) / whole).toFixed(2)}%`;

/** In the app's pixels, where it leaves room for them. */
const trafficLights = ({ width, height }: Size): string => html`<svg class="lights-over" viewBox="0 0 ${width} ${height}" aria-hidden="true">
  <circle cx="22" cy="16" r="6" fill="#ff5f57"/><circle cx="42" cy="16" r="6" fill="#febc2e"/><circle cx="62" cy="16" r="6" fill="#28c840"/></svg>`;

const button = ({ x, y, ...box }: Box, { label, does, isPressed }: Press, { width, height }: Size, where: string): string => html`<button type="button" class="spot ${where}" data-key="${where}-${does}" data-do="${does}" aria-label="${label}" ${isPressed !== undefined && `aria-pressed="${isPressed}"`}
  style="left:${percent(x, width)};top:${percent(y, height)};width:${percent(box.width, width)};height:${percent(box.height, height)}"></button>`;

function buttons({ size, spots = {} }: Picture, presses: Readonly<Record<string, Press>>, where: string): readonly string[] {
  return Object.entries(presses).flatMap(([name, press]) => {
    const box = spots[name];
    return box ? [button(box, press, size, where)] : [];
  });
}

/** What is inside a `.shot`: it changes with the state, the frame stays. */
export function shot({ section, album, name, wideName = name, alt, presses = {}, isFirst = false, narrowUpTo = PHONE_UP_TO }: Shot): string {
  const isNarrow = `(max-width: ${narrowUpTo}px)`;
  const wide = album[wideName];
  if (!wide) throw new Error(`No picture ${wideName} in ${section}`);
  const narrowName = album[`${name}-phone`] ? `${name}-phone` : wideName;
  const narrow = album[narrowName]!;
  const wideAddress = (theme: "light" | "dark"): string => `shots/${section}/${wideName}-${theme}.webp`;
  const narrowAddress = (theme: "light" | "dark"): string => `shots/${section}/${narrowName}-${theme}.webp`;
  return html`<picture>
  <source media="${isNarrow} and ${DARK}" srcset="${narrowAddress("dark")}" ${measures(narrow.size)}>
  <source media="${isNarrow}" srcset="${narrowAddress("light")}" ${measures(narrow.size)}>
  <source media="${DARK}" srcset="${wideAddress("dark")}" ${measures(wide.size)}>
  <img src="${wideAddress("light")}" ${measures(wide.size)} alt="${alt}" ${isFirst ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
</picture>${wide.isWindow && trafficLights(wide.size)}${buttons(wide, presses, "on-wide")}${buttons(narrow, presses, "on-phone")}`;
}
