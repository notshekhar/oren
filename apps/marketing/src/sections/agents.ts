import { html } from "../html";
import registry from "./registry.json";

/** Those that oren has its own settings and sign-in for. The others are the ACP registry's. */
const BUILT_ON = ["Claude Code", "Codex", "OpenCode", "Antigravity", "Grok Build", "loop"];

export const agents = html`<section class="agents wrap" id="agents">
  <h2 class="said">oren has no model to sell you. It knows the six in blue by heart, the rest come from the <a href="https://agentclientprotocol.com">ACP</a> registry, and any other agent that speaks ACP works too.</h2>
  <ul>${BUILT_ON.map((name) => html`<li class="is-ours">${name}</li>`)}${registry.map((name) => html`<li>${name}</li>`)}</ul>
</section>`;
