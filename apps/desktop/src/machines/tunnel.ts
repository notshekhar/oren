/**
 * A port of a machine's own localhost, reached from another machine.
 *
 * Each connection is a WebSocket of its own beside the machines' main one, so
 * a large download can't hold up calls. A tunnel lives only as long as the
 * main connection, whose heartbeat notices that a machine is gone. It has
 * none itself: a page that stops reading would leave its pings unanswered.
 */
import type { IncomingMessage } from "node:http";
import { connect, type Socket } from "node:net";
import { pipeline, type Duplex } from "node:stream";

import { createWebSocketStream, WebSocketServer, type WebSocket } from "ws";

import { TUNNEL_PREFIX } from "./protocol.js";

/** Dev servers pick one or the other, some depending on the Node they run on. */
const LOOPBACK_ADDRESSES = ["127.0.0.1", "::1"];
const PORT_MAX = 65_535;

export class NothingListensError extends Error {
  constructor(readonly port: number) {
    super(`Nothing is running on localhost:${port}`);
  }
}
/** The machine answered, but knows no tunnels: its oren is from before they existed. */
export class NoTunnelsError extends Error {}

/** The port a tunnel's path asks for; null for any other path. */
export function tunnelPort(path: string): number | null {
  if (!path.startsWith(TUNNEL_PREFIX)) return null;
  const digits = path.slice(TUNNEL_PREFIX.length);
  const port = Number(digits);
  return /^\d{1,5}$/.test(digits) && port > 0 && port <= PORT_MAX ? port : null;
}

/** Connects to a port of this machine's localhost, and to nothing else. */
export async function connectLocalhost(port: number): Promise<Socket> {
  for (const host of LOOPBACK_ADDRESSES) {
    const socket = await tryConnect(host, port);
    if (socket) return socket;
  }
  throw new NothingListensError(port);
}

function tryConnect(host: string, port: number): Promise<Socket | null> {
  return new Promise((resolve) => {
    const socket = connect({ host, port, noDelay: true });
    socket.once("connect", () => resolve(socket));
    socket.on("error", () => resolve(null));
  });
}

/** Carries bytes both ways until either side ends; a side that breaks takes the other with it. */
export function join(one: Duplex, other: Duplex): void {
  pipeline(one, other, () => undefined);
  pipeline(other, one, () => undefined);
}

/** The asking end: the tunnel, once the machine there has reached the port. */
export function tunnelOver(socket: WebSocket, port: number): Promise<Duplex> {
  return new Promise((resolve, reject) => {
    socket.on("open", () => resolve(createWebSocketStream(socket)));
    socket.on("unexpected-response", (_request, { statusCode }) => {
      reject(statusCode === 502 ? new NothingListensError(port) : new NoTunnelsError());
      socket.terminate();
    });
    socket.on("error", reject);
  });
}

interface TunnelRequest {
  readonly request: IncomingMessage;
  readonly socket: Duplex;
  readonly head: Buffer;
  readonly port: number;
  readonly deviceId: string;
  /** Asked again once the port has answered: the device may have left meanwhile. */
  readonly isConnected: () => boolean;
}

/** The answering end: every tunnel other machines have into this one. */
export class Tunnels {
  readonly #open = new Map<WebSocket, string>();
  /** Not compressed: most of what a dev server sends is small or compressed already. */
  readonly #sockets = new WebSocketServer({ noServer: true, perMessageDeflate: false });

  async accept({ request, socket, head, port, deviceId, isConnected }: TunnelRequest): Promise<void> {
    socket.on("error", () => socket.destroy());
    const target = await connectLocalhost(port).catch(() => null);
    if (!target) return refuseUpgrade(socket, "502 Bad Gateway");
    if (!isConnected() || socket.destroyed) {
      target.destroy();
      socket.destroy();
      return;
    }
    this.#sockets.handleUpgrade(request, socket, head, (ws) => {
      this.#open.set(ws, deviceId);
      ws.on("close", () => this.#open.delete(ws));
      join(createWebSocketStream(ws), target);
    });
  }

  /** Ends a device's tunnels: it left, or was removed. */
  drop(deviceId: string): void {
    for (const [ws, owner] of this.#open) if (owner === deviceId) ws.terminate();
  }
}

export function refuseUpgrade(socket: Duplex, status: string): void {
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
}
