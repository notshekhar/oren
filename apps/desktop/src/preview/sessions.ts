/**
 * The browser panel's sessions: one for this computer, one for each other
 * machine. In a machine's session `localhost` and files are that machine's,
 * and its cookies are kept apart, as two machines' `localhost:3000` are two
 * sites. Websites are reached from this computer in all of them.
 */
import { app, session, type Session } from "electron";
import { fileURLToPath } from "node:url";

import { mimeType } from "../apis/mimeTypes.js";
import type { MachineSource, SourceOn } from "../machines/source.js";
import { LocalhostProxy } from "./localhostProxy";
import { PREVIEW_PARTITION } from "./types";

/** The renderer's name for this computer (PRIMARY_LOCAL_ENVIRONMENT_ID); any other environment is a machine's id. */
const THIS_COMPUTER = "primary";
/** Everything goes out directly except loopback, which Chromium would otherwise never send to a proxy. */
const ONLY_LOCALHOST = "*;<-loopback>";

export class PreviewSessions {
  readonly #sourceOn: SourceOn;
  /** By the loopback port each listens on. */
  readonly #proxies = new Map<number, LocalhostProxy>();
  readonly #machines = new Map<string, Promise<string>>();

  constructor(sourceOn: SourceOn) {
    this.#sourceOn = sourceOn;
    app.on("login", (event, _contents, _details, { isProxy, port }, answer) => {
      const proxy = isProxy ? this.#proxies.get(port) : undefined;
      if (!proxy) return;
      event.preventDefault();
      answer(proxy.username, proxy.password);
    });
  }

  /** The partition for pages opened on an environment, ready to use. */
  partitionFor(environmentId: string): Promise<string> {
    if (environmentId === THIS_COMPUTER) return Promise.resolve(PREVIEW_PARTITION);
    const known = this.#machines.get(environmentId);
    if (known) return known;
    const opening = this.#open(environmentId);
    this.#machines.set(environmentId, opening);
    opening.catch(() => this.#machines.delete(environmentId));
    return opening;
  }

  /** Every session a page has been opened in since oren started. */
  async all(): Promise<Session[]> {
    const partitions = await Promise.all(this.#machines.values());
    return [PREVIEW_PARTITION, ...partitions].map((partition) => session.fromPartition(partition));
  }

  close(): void {
    for (const proxy of this.#proxies.values()) proxy.stop();
  }

  async #open(machineId: string): Promise<string> {
    const partition = `${PREVIEW_PARTITION}-${machineId}`;
    const source = this.#sourceOn(machineId);
    const proxy = new LocalhostProxy(source.connect);
    const port = await proxy.start();
    this.#proxies.set(port, proxy);
    const machineSession = session.fromPartition(partition);
    await machineSession.setProxy({ mode: "fixed_servers", proxyRules: `127.0.0.1:${port}`, proxyBypassRules: ONLY_LOCALHOST });
    machineSession.protocol.handle("file", (request) => fileOn(source, request.url));
    return partition;
  }
}

async function fileOn(source: MachineSource, url: string): Promise<Response> {
  const path = fileURLToPath(url);
  const bytes = await source.readFile(path).catch(() => null);
  if (!bytes) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: { "content-type": mimeType(path) } });
}
