import { html } from "../html";
import { paintingPlace } from "../paint/markup";
import { threadPaint } from "../paint/wanted";
import { listDemo } from "../shots/list";
import { shotFrame, sideOf } from "./shotFrame";

const paint = threadPaint(listDemo.initial);

export const calm = html`<section class="calm wrap" id="threads" data-demo="${listDemo.name}">
  <div class="line-across" data-stage>${paintingPlace("thread-across", paint)}</div>
  <div class="calm-text"><h2>A list, not an inbox.</h2>
    <p>Threads work, ask, finish and fail. You see it in their row, and the row stays where it is.</p></div>
  ${shotFrame(listDemo, "oren's list of threads.")}
  <div class="line-down" data-stage>${paintingPlace("thread-below", paint)}</div>
  <div class="calm-says" data-part="side" aria-live="polite">${sideOf(listDemo)}</div>
</section>`;
