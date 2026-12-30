/** The browser panel on another machine's localhost: two orens over real sockets, a real server there, a real proxy here. */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { once } from "node:events";
import { createServer, request, type IncomingMessage, type RequestListener, type Server } from "node:http";
import { connect, type AddressInfo, type Socket } from "node:net";
import { text } from "node:stream/consumers";
import WebSocket, { WebSocketServer } from "ws";

import { replyScript, waitFor } from "../core/testing.js";
import { FakeNetwork, pairMachines, removeMachine, testMachine, type TestMachine } from "../machines/testing.js";
import { LocalhostProxy } from "./localhostProxy.js";

let laptop: TestMachine;
let studio: TestMachine;
let studioId: string;
let proxy: LocalhostProxy;
let proxyPort: number;
let servers: Server[];

beforeEach(async () => {
  servers = [];
  const network = new FakeNetwork();
  studio = testMachine(network, "studio", replyScript);
  laptop = testMachine(network, "laptop", replyScript);
  studio.tailnet.start();
  laptop.tailnet.start();
  await studio.machines.call("machines.setSharing", { on: true });
  studioId = await pairMachines(laptop, studio, "studio");
  proxy = new LocalhostProxy(laptop.machines.source(studioId).connect);
  proxyPort = await proxy.start();
});

afterEach(async () => {
  proxy.stop();
  await laptop.stop();
  await studio.stop();
  for (const server of servers) {
    server.close();
    server.closeAllConnections();
  }
  removeMachine(laptop);
  removeMachine(studio);
});

/** A server at the studio; resolves with its port. */
async function serve(answer: RequestListener, host = "127.0.0.1"): Promise<number> {
  const server = createServer(answer).listen(0, host);
  servers.push(server);
  await once(server, "listening");
  return (server.address() as AddressInfo).port;
}

const password = () => `Basic ${Buffer.from(`${proxy.username}:${proxy.password}`).toString("base64")}`;

/** As the browser asks a proxy for an http page. */
async function browse(url: string, { method = "GET", body = "", headers = {} }: { method?: string; body?: string; headers?: Record<string, string> } = {}): Promise<IncomingMessage> {
  const asked = request({ host: "127.0.0.1", port: proxyPort, method, path: url, headers: { host: new URL(url).host, "proxy-authorization": password(), ...headers } });
  asked.end(body);
  const [answer] = (await once(asked, "response")) as [IncomingMessage];
  return answer;
}

/** As the browser asks a proxy for a connection of its own; resolves with it and the proxy's first line. */
async function connectThrough(host: string): Promise<{ socket: Socket; status: string }> {
  const socket = connect(proxyPort, "127.0.0.1");
  socket.write(`CONNECT ${host} HTTP/1.1\r\nHost: ${host}\r\nProxy-Authorization: ${password()}\r\n\r\n`);
  const [head] = (await once(socket, "data")) as [Buffer];
  return { socket, status: head.toString().split("\r\n")[0]! };
}

test("a page is the machine's own, with its address, cookies and form posts as they are", async () => {
  const port = await serve(async (asked, answer) => {
    answer.setHeader("set-cookie", ["a=1; HttpOnly", "b=2"]);
    answer.end(`${asked.method} ${asked.headers.host}${asked.url} ${asked.headers["proxy-authorization"]} ${await text(asked)}`);
  });
  const answer = await browse(`http://localhost:${port}/sign-in?next=%2F`, { method: "POST", body: "name=x" });
  expect(await text(answer)).toBe(`POST localhost:${port}/sign-in?next=%2F undefined name=x`);
  expect(answer.headers["set-cookie"]).toEqual(["a=1; HttpOnly", "b=2"]);
  expect(await text(await browse(`http://app.localhost:${port}/`))).toStartWith(`GET app.localhost:${port}/`);
});

test("a server listening on ::1 only is found too", async () => {
  const port = await serve((_asked, answer) => answer.end("six"), "::1");
  expect(await text(await browse(`http://localhost:${port}/`))).toBe("six");
});

test("a large file arrives whole", async () => {
  const file = Buffer.alloc(30 * 1024 * 1024, "oren");
  const port = await serve((_asked, answer) => answer.end(file));
  const chunks = await Array.fromAsync(await browse(`http://localhost:${port}/`));
  expect(Buffer.concat(chunks as Buffer[]).equals(file)).toBe(true);
});

test("pages share connections, and one the server closed meanwhile is not a failure", async () => {
  let connections = 0;
  const port = await serve((_asked, answer) => answer.end("ok"));
  const [server] = servers;
  server!.on("connection", () => connections++);
  for (let i = 0; i < 5; i++) expect(await text(await browse(`http://localhost:${port}/`))).toBe("ok");
  expect(connections).toBe(1);
  server!.closeAllConnections();
  expect(await text(await browse(`http://localhost:${port}/`))).toBe("ok");
});

test("live reload's WebSocket works both ways", async () => {
  const port = await serve((_asked, answer) => answer.end());
  new WebSocketServer({ server: servers[0]! }).on("connection", (ws) => ws.on("message", (said) => ws.send(`heard ${String(said)}`)));
  const { socket, status } = await connectThrough(`localhost:${port}`);
  expect(status).toContain("200");
  const live = new WebSocket(`ws://localhost:${port}/`, { createConnection: () => socket });
  live.on("open", () => live.send("hi"));
  const [heard] = (await once(live, "message")) as [Buffer];
  expect(heard.toString()).toBe("heard hi");
  live.terminate();
});

test("says why there is no page: nothing runs there, or the machine is away", async () => {
  const port = await serve((_asked, answer) => answer.end());
  servers[0]!.close();
  const nothing = await browse(`http://localhost:${port}/`);
  expect(nothing.statusCode).toBe(502);
  expect(await text(nothing)).toContain(`Nothing is running on localhost:${port} on studio`);
  expect((await connectThrough(`localhost:${port}`)).status).toContain("502");
  await studio.machines.call("machines.setSharing", { on: false });
  await waitFor(() => laptop.heard.some(({ method }) => method === "machines.changed"));
  expect(await text(await browse(`http://localhost:${port}/`))).toContain("studio is offline");
});

test("a connection ends when the machine takes this one's access away", async () => {
  const port = await serve((_asked, answer) => answer.write("waiting"));
  const { socket } = await connectThrough(`localhost:${port}`);
  socket.write(`GET / HTTP/1.1\r\nHost: localhost\r\n\r\n`);
  await once(socket, "data");
  const { devices } = (await studio.machines.call("machines.status", {})) as { devices: { id: string }[] };
  await studio.machines.call("machines.removeDevice", { id: devices[0]!.id });
  await once(socket, "close");
});

test("it carries nothing without the password, and nothing but localhost", async () => {
  let asked = 0;
  const port = await serve((_asked, answer) => {
    asked++;
    answer.end();
  });
  const stranger = await browse(`http://localhost:${port}/`, { headers: { "proxy-authorization": "Basic b3Jlbjp4" } });
  expect(stranger.statusCode).toBe(407);
  expect((await browse(`http://192.168.1.1:${port}/`)).statusCode).toBe(403);
  expect((await connectThrough("example.com:443")).status).toContain("502");
  expect(asked).toBe(0);
});
