import { html } from "../html";
import { paintingPlace } from "../paint/markup";
import { forkPaint } from "../paint/wanted";
import { splittingDemo } from "../shots/splitting";
import { shotFrame, sideOf } from "./shotFrame";

const paint = forkPaint(splittingDemo.initial);

export const splitting = html`<section class="fork" id="subthreads" data-demo="${splittingDemo.name}">
  <div class="fork-text wrap"><h2>Then they split the work.</h2>
    <p>Each job goes to the agent that suits it, in a thread of its own that you can open and steer. When one gets stuck, you answer it right here in the chat. Go on, two of them asked.</p></div>
  <div class="fork-stage wrap" data-stage>
    <div class="line-across">${paintingPlace("fork-across", paint)}</div>
    <div class="line-down">${paintingPlace("fork-down", paint)}</div>
    <div class="lane-ends" data-part="side">${sideOf(splittingDemo)}</div>
    ${shotFrame(splittingDemo, "A thread with three subthreads, two of which ask something.")}
  </div>
</section>`;
