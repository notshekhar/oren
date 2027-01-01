import { defineConfig, type Plugin } from "vite-plus";
import { page } from "./src/page";

const withSlash = (address: string): string => (address.endsWith("/") ? address : `${address}/`);

/** Where the page will live: `SITE_URL`, or the project's own address when Vercel builds it. Empty until there is one. */
function siteUrl({ SITE_URL, VERCEL_PROJECT_PRODUCTION_URL }: NodeJS.ProcessEnv): string {
  if (SITE_URL) return withSlash(SITE_URL);
  return VERCEL_PROJECT_PRODUCTION_URL ? withSlash(`https://${VERCEL_PROJECT_PRODUCTION_URL}`) : "";
}

/** Before Vite reads the document, so it finds the script, the styles and the fonts in it. */
const writtenPage = (): Plugin => ({
  name: "oren-written-page",
  transformIndexHtml: { order: "pre", handler: () => page(siteUrl(process.env)) },
});

export default defineConfig({
  // Relative addresses, so the page also works from a folder of a site.
  base: "./",
  plugins: [writtenPage()],
  server: { host: "127.0.0.1", port: Number(process.env.PORT ?? 47120), strictPort: true },
  preview: { host: "127.0.0.1", port: Number(process.env.PORT ?? 47120), strictPort: true },
});
