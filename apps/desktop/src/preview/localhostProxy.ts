/**
 * Another machine's localhost, as the HTTP proxy a browser session can be
 * given. `localhost` then means that machine, with the address left as it is,
 * so sign-in cookies, redirects and live reload work as they do over there.
 *
 * It listens on this computer's loopback and asks for a password only oren
 * knows, so no other program here can use it to reach the machine.
 */
import { randomBytes, timingSafeEqual } from "node:crypto";
import { once } from "node:events";
import { Agent, createServer, request as requestHttp, type ClientRequest, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";

import type { MachineSource } from "../machines/source.js";
import { join } from "../machines/tunnel.js";

type Connect = MachineSource["connect"];

const REALM = "oren";
/** What the browser says to the proxy itself, not to the page's server. */
const PROXY_HEADERS = ["proxy-authorization", "proxy-connection"];
/** Requests that may be sent twice without harm. */
const REPEATABLE = new Set(["GET", "HEAD"]);

/** What Node's agent sets on a connection it keeps, and a tunnel has no use for. */
const TCP_ONLY = { setKeepAlive() {}, setTimeout() {}, ref() {}, unref() {} };

/** Keeps connections to the machine's servers open: a page of many modules would wait for a new one each time. */
class TunnelAgent extends Agent {
  readonly #connect: Connect;

  constructor(connect: Connect) {
    super({ keepAlive: true });
    this.#connect = connect;
  }

  override createConnection(options: { port?: number | string | null }, done: (error: Error | null, stream: Duplex) => void): undefined {
    this.#connect(Number(options.port)).then(
      (tunnel) => done(null, Object.assign(tunnel, TCP_ONLY)),
      (error: Error) => done(error, undefined as never),
    );
  }
}

export class LocalhostProxy {
  readonly username = "oren";
  readonly password = randomBytes(24).toString("hex");
  readonly #connect: Connect;
  readonly #agent: TunnelAgent;
  readonly #server: Server;
  readonly #sockets = new Set<Duplex>();

  constructor(connect: Connect) {
    this.#connect = connect;
    this.#agent = new TunnelAgent(connect);
    this.#server = createServer((request, response) => this.#forward(request, response));
    this.#server.on("connect", (request, socket, head) => void this.#tunnel(request, socket, head));
  }

  /** Resolves with the loopback port it listens on. */
  async start(): Promise<number> {
    this.#server.listen(0, "127.0.0.1");
    await once(this.#server, "listening");
    return (this.#server.address() as AddressInfo).port;
  }

  stop(): void {
    this.#agent.destroy();
    for (const socket of this.#sockets) socket.destroy();
    this.#server.close();
    this.#server.closeAllConnections();
  }

  /** A plain http page: the browser hands the whole request over. */
  #forward(request: IncomingMessage, response: ServerResponse): void {
    if (!this.#isAllowed(request)) {
      response.writeHead(407, { "proxy-authenticate": `Basic realm="${REALM}"` }).end();
      return;
    }
    const url = URL.canParse(request.url ?? "") ? new URL(request.url!) : null;
    if (url?.protocol !== "http:") return void response.writeHead(400).end();
    const port = isLocalhost(url.hostname) ? Number(url.port || 80) : null;
    if (port === null) return void response.writeHead(403).end();
    const upstream = this.#ask(request, response, port, `${url.pathname}${url.search}`);
    request.pipe(upstream);
  }

  #ask(request: IncomingMessage, response: ServerResponse, port: number, path: string): ClientRequest {
    const headers = { ...request.headers };
    for (const name of PROXY_HEADERS) delete headers[name];
    const upstream = requestHttp({ agent: this.#agent, host: "localhost", port, path, method: request.method, headers });
    // The page went away before the answer was through.
    response.once("close", () => !response.writableFinished && upstream.destroy());
    upstream.on("response", (answer) => {
      response.writeHead(answer.statusCode ?? 502, answer.statusMessage, answer.headers);
      answer.pipe(response);
      answer.on("error", () => response.destroy());
    });
    upstream.on("error", (error) => {
      if (response.headersSent || response.destroyed) return void response.destroy();
      // The server there may have closed a kept connection just as it was used again.
      if (upstream.reusedSocket && REPEATABLE.has(request.method ?? "")) return void this.#ask(request, response, port, path).end();
      response.writeHead(502, { "content-type": "text/html; charset=utf-8" }).end(problemPage(error));
    });
    return upstream;
  }

  /** https and WebSockets: the browser asks for a connection and speaks for itself. */
  async #tunnel(request: IncomingMessage, socket: Duplex, head: Buffer): Promise<void> {
    socket.on("error", () => socket.destroy());
    this.#sockets.add(socket);
    socket.once("close", () => this.#sockets.delete(socket));
    if (!this.#isAllowed(request)) {
      socket.end(`HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="${REALM}"\r\nContent-Length: 0\r\n\r\n`);
      return;
    }
    const target = URL.canParse(`http://${request.url}`) ? new URL(`http://${request.url}`) : null;
    const stream = target && isLocalhost(target.hostname) ? await this.#connect(Number(target.port || 80)).catch(() => null) : null;
    if (!stream) return void socket.end("HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\n\r\n");
    socket.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    if (head.length > 0) stream.write(head);
    join(socket, stream);
  }

  #isAllowed(request: IncomingMessage): boolean {
    const wanted = Buffer.from(`Basic ${Buffer.from(`${this.username}:${this.password}`).toString("base64")}`);
    const given = Buffer.from(request.headers["proxy-authorization"] ?? "");
    return given.length === wanted.length && timingSafeEqual(given, wanted);
  }
}

function isLocalhost(host: string): boolean {
  return host === "localhost" || host.endsWith(".localhost") || host === "[::1]" || /^127\.\d+\.\d+\.\d+$/.test(host);
}

/** Why there is no page, where the page would be. */
function problemPage(error: Error): string {
  const text = error.message.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  return `<!doctype html><meta name="color-scheme" content="light dark"><title>Can't open this page</title>
<body style="margin:0;height:100vh;display:grid;place-items:center;font:14px system-ui;color:GrayText;background:Canvas"><p>${text}</p>`;
}
