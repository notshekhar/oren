import { html } from "../html";
import { paintingPlace } from "../paint/markup";
import { wholeRing } from "../paint/wanted";
import { BUILDS, downloadUrl, INSTALL_COMMAND, RELEASES_URL, REPO_URL, UNQUARANTINE_COMMAND, WINDOWS_INSTALL_COMMAND } from "../site";
import { command } from "./parts";

export const install = html`<section class="install wrap" id="install">
  ${paintingPlace("logo", wholeRing)}
  <div class="install-text">
    <h2>One line, and it’s in.</h2>
    <p>Paste yours in a terminal. It picks the right build, checks it, and puts oren with your other apps.</p>
    <h3>Mac and Linux</h3>${command(INSTALL_COMMAND, "the install command")}
    <h3>Windows, in PowerShell</h3>${command(WINDOWS_INSTALL_COMMAND, "the install command for Windows")}
    <p>Or download it yourself:</p>
    <ul>${BUILDS.map((build) => html`<li><a href="${downloadUrl(build)}" data-build="${build.id}">${build.name}</a><span class="yours">yours</span></li>`)}</ul>
    <details><summary>Downloaded it on a Mac? There is one more step.</summary><p>Apple hasn't notarized oren, so macOS calls a downloaded copy damaged. Move it to Applications, then run:</p>
      ${command(UNQUARANTINE_COMMAND, "the command that lets macOS open oren")}</details>
  </div>
</section>
<footer class="bottom wrap"><nav aria-label="Links"><a href="${REPO_URL}">GitHub</a><a href="${RELEASES_URL}">Releases</a><a href="${REPO_URL}/issues">Report a problem</a></nav>
  <p>The agents' names and marks belong to their makers. They're here because oren runs them, not because they said anything nice about it.</p></footer>`;
