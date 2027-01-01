/** Builds the page and serves it on this computer only, until Ctrl+C. */
import { join, normalize } from "node:path";
import { build } from "./build";

const PORT = Number(process.env.PORT ?? 47120);
const out = await build();

const server = Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  async fetch(request) {
    const { pathname } = new URL(request.url);
    const file = Bun.file(join(out, normalize(pathname.endsWith("/") ? `${pathname}index.html` : pathname)));
    return (await file.exists()) ? new Response(file) : new Response("Not found", { status: 404 });
  },
});
console.log(`oren's page: ${server.url}`);
