import { html } from "../html";
import { paintingPlace } from "../paint/markup";
import { wholeRing } from "../paint/wanted";
import { command, downloadButton } from "./parts";
import { heroDemo } from "../shots/hero";
import { shotFrame, sideOf } from "./shotFrame";
import { INSTALL_COMMAND, WINDOWS_INSTALL_COMMAND } from "../site";

export const hero = html`<section class="hero wrap" data-demo="${heroDemo.name}">
  <div class="hero-paint">${paintingPlace("ring", wholeRing)}</div>
  <div class="hero-text">
    <h1>All your coding agents in one calm window.</h1>
    <p class="lede">Claude Code, Codex, Grok and the rest, on the plans you already pay for.</p>
    <div class="get">${downloadButton}<a href="#install" data-other-systems>macOS, Windows and Linux</a></div>
    <div class="their-command">${command(INSTALL_COMMAND, "the install command")}${command(WINDOWS_INSTALL_COMMAND, "the install command for Windows")}</div>
    <div class="agent-row"><span id="agent-row-says">Put one in the window:</span>
      <div role="group" aria-labelledby="agent-row-says" data-part="side">${sideOf(heroDemo)}</div></div>
  </div>
  ${shotFrame(heroDemo, "oren, as it looks on a Mac. You can open its threads.")}
</section>`;
