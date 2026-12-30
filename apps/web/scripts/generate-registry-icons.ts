/**
 * Regenerates `src/loop/providers/registryIcons.json`: the mark of every agent
 * in the ACP registry, by its id there.
 *
 *     bun run scripts/generate-registry-icons.ts
 *
 * The output is committed, for the same reasons as generate-provider-icons.ts:
 * an icon shows at once and with no network. Run it before a release to pick
 * up agents new in the registry; until then theirs is loaded from the web.
 */
import { join } from "node:path";

import type { ShippedMark } from "../src/loop/providers/shippedMarks.ts";

const REGISTRY = "https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json";
const OUTPUT = join(import.meta.dir, "..", "src", "loop", "providers", "registryIcons.json");

async function read(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
}

/** What the root says of its size and of being an SVG; the rest (fill, stroke) its content inherits. */
const ROOT_ONLY = /\s(?:xmlns(?::\w+)?|width|height|viewBox|id|class|role|version|aria-\w+)=(?:"[^"]*"|'[^']*')/g;
/** The content is put into oren's page as it is, so it may only draw. */
const NOT_A_DRAWING = /<(?:script|foreignObject|image|use|a|style|iframe|animate|set)\b|\son\w+=|url\(\s*['"]?(?!#)|javascript:/i;

async function icon(url: string): Promise<ShippedMark> {
  const svg = (await read(url)).trim().replace(/\s*\n\s*/g, " ");
  const [, root, content] = /<svg\b([^>]*)>(.*)<\/svg>/i.exec(svg) ?? [];
  const viewBox = /\sviewBox="([^"]+)"/.exec(root ?? "")?.[1];
  if (root === undefined || content === undefined || !viewBox) throw new Error(`${url} is not an SVG with a viewBox`);
  if (NOT_A_DRAWING.test(svg)) throw new Error(`${url} does more than draw: look at it before shipping it`);
  return { viewBox, body: `<g${root.replace(ROOT_ONLY, "").trimEnd()}>${content.trim()}</g>` };
}

const { agents } = JSON.parse(await read(REGISTRY)) as { agents: { id: string; icon?: string }[] };
const withIcon = agents.flatMap(({ id, icon: url }) => (url ? [{ id, url }] : [])).toSorted((a, b) => a.id.localeCompare(b.id));
const icons = await Promise.all(withIcon.map(async ({ id, url }) => [id, await icon(url)] as const));
await Bun.write(OUTPUT, `${JSON.stringify(Object.fromEntries(icons), null, 2)}\n`);
console.log(`wrote ${OUTPUT} (${icons.length} marks)`);
