/**
 * The marks of agents added from the ACP registry, kept with oren's data.
 *
 * The registry gives each as a web address. Drawn from there, a mark was
 * missing whenever its first request was slow, blocked or offline, and stayed
 * missing until something drew it again. Kept as a data URL it is there with
 * the agent's name.
 */
import type { Settings } from "../store/settings.js";

const ICONS_KEY = "agents.icons";
/** The registry's marks are about 1 KB; anything this big is not one. */
const MAX_BYTES = 64 * 1024;
const FETCH_TIMEOUT_MS = 15_000;
/** Before each try: a laptop just opened is often a few seconds from being online. */
const RETRY_AFTER_MS = [0, 3_000, 30_000];

type KeptIcons = Readonly<Record<string, string>>;

const keptIcons = (settings: Settings): KeptIcons => settings.get<KeptIcons>(ICONS_KEY) ?? {};

/** The icon as kept here, or its web address until it is. */
export function agentIcon(settings: Settings, url: string): string {
  return keptIcons(settings)[url] ?? url;
}

async function fetchIcon(url: string, fetchImpl: typeof fetch): Promise<string> {
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const svg = Buffer.from(await response.arrayBuffer());
  // A sign-in page of a hotel's network answers 200 too.
  if (svg.length > MAX_BYTES || !/<svg[\s>]/i.test(svg.toString("utf8"))) throw new Error(`${url} is not an SVG icon`);
  return `data:image/svg+xml;base64,${svg.toString("base64")}`;
}

export interface KeepIconsOptions {
  readonly fetch?: typeof fetch;
  readonly wait?: (ms: number) => Promise<void>;
}

/** Fetches what `urls` lack here. Gives whether any was added; one that can't be had is left for the next start. */
export async function keepAgentIcons(settings: Settings, urls: readonly string[], options: KeepIconsOptions = {}): Promise<boolean> {
  const wait = options.wait ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  let missing = urls.filter((url) => !keptIcons(settings)[url]);
  const before = missing.length;
  for (const delay of RETRY_AFTER_MS) {
    if (missing.length === 0) break;
    await wait(delay);
    const results = await Promise.allSettled(missing.map((url) => fetchIcon(url, options.fetch ?? fetch)));
    const fetched = missing.flatMap((url, index) => {
      const result = results[index]!;
      return result.status === "fulfilled" ? [[url, result.value] as const] : [];
    });
    if (fetched.length > 0) settings.set(ICONS_KEY, { ...keptIcons(settings), ...Object.fromEntries(fetched) });
    missing = missing.filter((url) => !fetched.some(([had]) => had === url));
  }
  return missing.length < before;
}
