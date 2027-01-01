import { html } from "../html";
import type { Demo } from "../shots/demo";

/** The app's picture as it stands before anything is pressed, so it is there without JavaScript too. */
export const shotFrame = <State>(demo: Demo<State>, label: string): string =>
  html`<div class="shot" role="group" aria-label="${label}" data-part="shot">${demo.view(demo.initial).shot}</div>`;

/** What stands beside it and changes with it. */
export const sideOf = <State>(demo: Demo<State>): string => demo.view(demo.initial).side ?? "";
