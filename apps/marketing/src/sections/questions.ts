import { html } from "../html";
import { REPO_URL } from "../site";

const QUESTIONS: readonly (readonly [string, string])[] = [
  ["Does oren cost anything?", "The download is free. Your agents cost what they cost: oren uses their own logins and plans, and shows you what each one spent."],
  ["Where do my conversations live?", "In a folder on your computer, <code>~/.oren</code>. There is no oren account. Your agents still talk to their own services, as they do without oren."],
  ["Why does macOS call it damaged?", 'Because the app isn\'t notarized by Apple, and that is how macOS puts it. The install command clears the flag for you. If you download the zip yourself, <a href="#install">there is one line to run</a>.'],
  ["Does it run on Windows?", "Yes, on 64-bit Windows 10 and 11, with an installer that needs no administrator. The build isn't signed, so SmartScreen may ask once: choose “More info”, then “Run anyway”. The iPhone Simulator panel is Mac only."],
  ["Can I read the code?", `Yes, it's all <a href="${REPO_URL}">on GitHub</a>.`],
];

export const questions = html`<section class="questions wrap" id="questions"><h2>Fair questions</h2>
  <dl>${QUESTIONS.map(([question, answer]) => html`<div><dt>${question}</dt><dd>${answer}</dd></div>`)}</dl></section>`;
