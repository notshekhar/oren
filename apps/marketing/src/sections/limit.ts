import { html } from "../html";
import { agentMark } from "../icons";
import { paintingPlace } from "../paint/markup";
import { limitPaint } from "../paint/wanted";
import { limitDemo } from "../shots/limit";
import { shotFrame, sideOf } from "./shotFrame";

const paint = limitPaint(limitDemo.initial);

export const limit = html`<section class="switch" id="switch" data-demo="${limitDemo.name}">
  <div class="switch-text wrap"><h2>Claude hit its limit.<br>The thread didn’t.</h2>
    <p>Pick another agent in the same thread and it carries on. oren hands it the conversation so far. Go on, choose who.</p></div>
  <div class="stage" data-stage>
    <div class="line-across">${paintingPlace("limit-across", paint)}</div>
    <div class="line-down">${paintingPlace("limit-down", paint)}</div>
    <p class="holder">${agentMark("claude")}<b>Claude Code</b><span>Back at 5:54 PM</span></p>
    ${shotFrame(limitDemo, "A thread whose agent you can switch.")}
    <div class="holder is-next" data-part="side" aria-live="polite">${sideOf(limitDemo)}</div>
  </div>
</section>`;
