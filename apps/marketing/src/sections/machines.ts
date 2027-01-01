import { html } from "../html";
import { paintingPlace } from "../paint/markup";
import { betweenPaint } from "../paint/wanted";
import { machinesDemo } from "../shots/machines";
import { shotFrame, sideOf } from "./shotFrame";

const paint = betweenPaint(machinesDemo.initial);

export const machines = html`<section class="machines wrap" id="machines" data-demo="${machinesDemo.name}">
  <h2>Your other computer, without getting up.</h2>
  <div class="machines-stage" data-stage>
    <div class="line-across">${paintingPlace("between-across", paint)}</div>
    <div class="line-down">${paintingPlace("between-down", paint)}</div>
    ${shotFrame(machinesDemo, "oren with three machines to pick from.")}
    <p class="machines-says">Pick a machine and all of oren becomes that machine: its threads, files, terminals and agents. Pairing takes a six-digit code, once. The connection is Tailscale, built in, with no oren server in between.</p>
    <div class="far" data-part="side">${sideOf(machinesDemo)}</div>
  </div>
</section>`;
