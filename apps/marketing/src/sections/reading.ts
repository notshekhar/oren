import { html } from "../html";
import { paintingPlace } from "../paint/markup";
import { gatherPaint } from "../paint/wanted";
import { readingDemo } from "../shots/reading";
import { shotFrame, sideOf } from "./shotFrame";

const paint = gatherPaint(readingDemo.initial);

export const reading = html`<section class="gather" id="threads-read" data-demo="${readingDemo.name}">
  <div class="switch-text wrap"><h2>Threads read each other.</h2>
    <p>Type @ and a thread’s name, and the agent reads what was worked out there, even if another agent did the working out. Or just ask: it can find your other threads, write to them, start new ones and hear when they are done.</p></div>
  <div class="gather-stage" data-stage>
    <div class="line-across comes">${paintingPlace("gather-across", paint)}</div>
    <div class="line-across goes">${paintingPlace("started-across", paint)}</div>
    <div class="line-down comes">${paintingPlace("gather-down", paint)}</div>
    <div class="line-down goes">${paintingPlace("started-down", paint)}</div>
    ${shotFrame(readingDemo, "A new thread that reads two others and starts a third.")}
    <div class="stroke-names" data-part="side">${sideOf(readingDemo)}</div>
  </div>
</section>`;
