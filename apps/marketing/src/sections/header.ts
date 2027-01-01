import { html } from "../html";
import { paintingSvg } from "../paint/markup";
import { PAINTINGS } from "../paint/paintings";
import { REPO_URL } from "../site";

export const header = html`<header class="top wrap">
  <a class="home" href="#top" aria-label="oren, top of the page">${paintingSvg(PAINTINGS.logo, "logo")}oren</a>
  <nav aria-label="Page"><a href="#switch" class="wide">What it does</a><a href="${REPO_URL}">GitHub</a><a href="#install">Install</a></nav>
</header>`;
