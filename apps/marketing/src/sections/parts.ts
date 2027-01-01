/** Pieces the page uses in more than one place. */
import { html } from "../html";
import { icon } from "../icons";
import { RELEASES_URL } from "../site";

/** A command to copy, broken where an address may end its line. */
export const command = (text: string, name: string): string => html`<div class="command"><code>${text.replace(".com/", ".com/<wbr>")}</code>
  <button type="button" data-copy="${text}" aria-label="Copy ${name}">${icon("copy")}${icon("check", "i copied")}<span data-label aria-live="polite">Copy</span></button></div>`;

/** Goes to all the builds until the visitor's own is known. */
export const downloadButton = html`<a class="button" href="${RELEASES_URL}" data-download>Download for Mac</a>`;
