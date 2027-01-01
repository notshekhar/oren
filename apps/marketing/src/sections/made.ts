import { html } from "../html";
import { cupsDemo } from "../shots/cups";
import { pageDemo } from "../shots/page";
import { shotFrame, sideOf } from "./shotFrame";

export const made = html`<section class="made wrap" id="apps">
  <div class="made-large" data-demo="${cupsDemo.name}"><h3>Need a small tool? Ask for one.</h3><p>It opens beside the chat, with its own code and its own data. Tap a few cups, then ask it for the whole week: the count stays.</p>
    ${shotFrame(cupsDemo, "A thread with a mini app open beside it. You can tap its cups.")}<p class="under" data-part="side">${sideOf(cupsDemo)}</p></div>
  <div class="made-small" data-demo="${pageDemo.name}"><h2>Some answers shouldn’t be text.</h2>
    <p>So agents can draw them: a chart, a diagram, a form. What you pick goes back to the agent as your next message.</p>
    ${shotFrame(pageDemo, "A thread whose answer is a small page. You can press its buttons.")}<p class="under" data-part="side">${sideOf(pageDemo)}</p></div>
</section>`;
