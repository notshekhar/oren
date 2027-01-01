/** Makes dist/: one HTML file, one stylesheet, one script, and what is in public/. */
import { cp, rm } from "node:fs/promises";
import { join } from "node:path";
import { page } from "../src/page";

const ROOT = join(import.meta.dir, "..");
/** `OUT_DIR`: to try something without touching the page that is being served. */
const OUT = process.env.OUT_DIR ?? join(ROOT, "dist");

async function bundle(entry: string, name: string): Promise<void> {
  const { success, logs, outputs } = await Bun.build({
    entrypoints: [join(ROOT, entry)],
    target: "browser",
    // A plain script, not a module, so the page also works opened as a file.
    format: "iife",
    minify: true,
    external: ["*.woff2"],
  });
  const [output] = outputs;
  if (!success || !output) throw new AggregateError(logs, `Couldn't bundle ${entry}`);
  await Bun.write(join(OUT, name), output);
}

const siteUrl = (address = ""): string => (address === "" || address.endsWith("/") ? address : `${address}/`);

export async function build(): Promise<string> {
  await rm(OUT, { recursive: true, force: true });
  await cp(join(ROOT, "public"), OUT, { recursive: true });
  await Promise.all([
    bundle("src/client/main.ts", "page.js"),
    bundle("src/styles/page.css", "page.css"),
    Bun.write(join(OUT, "index.html"), page(siteUrl(process.env.SITE_URL))),
  ]);
  return OUT;
}

if (import.meta.main) console.log(`Built ${join(await build(), "index.html")}`);
