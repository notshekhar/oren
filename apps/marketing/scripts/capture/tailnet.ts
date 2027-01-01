/**
 * Stands in for oren's Tailscale program, which needs an account: two orens on this computer find each other through
 * a folder instead. It speaks the program's own lines with oren; everything the two then say to each other is theirs.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { type AddressInfo, connect, createServer, type Socket } from "node:net";
import { join } from "node:path";
import { createInterface } from "node:readline";

interface Shared {
  readonly port: number;
  readonly secret: string;
}

const SHARED = process.env.TAILNET_FOLDER!;
const SECRET = process.env.OREN_TAILNET_SECRET!;
const name = process.argv[process.argv.indexOf("-hostname") + 1]!;
const HEAD_ENDS = "\r\n\r\n";

const fileOf = (host: string): string => join(SHARED, `${host}.json`);
const sharedBy = (host: string): Shared => JSON.parse(readFileSync(fileOf(host), "utf8"));
const say = (message: object): void => void process.stdout.write(`${JSON.stringify(message)}\n`);

/** `/peer/<host>/<path>` becomes `/<path>` over there, with that oren's secret instead of this one's. */
function readdress(head: string): { head: string; port: number } {
  const [request = "", ...headers] = head.split("\r\n");
  const [, host = ""] = /\/peer\/([^/ ]+)\//.exec(request) ?? [];
  const { port, secret } = sharedBy(host);
  const isUpgrade = headers.some((line) => /^upgrade:/i.test(line));
  const kept = headers.filter((line) => !/^x-oren-tailnet-secret:/i.test(line) && (isUpgrade || !/^connection:/i.test(line)));
  // One request to a connection, because only the first is readdressed.
  const added = [`x-oren-tailnet-secret: ${secret}`, ...(isUpgrade ? [] : ["connection: close"])];
  return { head: [request.replace(/\/peer\/[^/ ]+\//, "/").replace(/ \S*$/, " HTTP/1.1"), ...kept, ...added].join("\r\n"), port };
}

function carry(socket: Socket): void {
  let start = Buffer.alloc(0);
  const read = (piece: Buffer) => {
    start = Buffer.concat([start, piece]);
    const end = start.indexOf(HEAD_ENDS);
    if (end < 0) return;
    socket.off("data", read);
    try {
      const { head, port } = readdress(start.subarray(0, end).toString("latin1"));
      const there = connect(port, "127.0.0.1", () => {
        there.write(head + HEAD_ENDS, "latin1");
        there.write(start.subarray(end + HEAD_ENDS.length));
        socket.pipe(there).pipe(socket);
      });
      there.on("error", () => socket.destroy());
    } catch {
      socket.destroy();
    }
  };
  socket.on("data", read);
  socket.on("error", () => undefined);
}

const peers = (): object[] => readdirSync(SHARED).map((file) => file.replace(".json", "")).filter((host) => host !== name).map((host) => ({ name: host, host, os: "linux", online: true }));

mkdirSync(SHARED, { recursive: true });
const proxy = createServer(carry).listen(0, "127.0.0.1", () => {
  const { port } = proxy.address() as AddressInfo;
  say({ type: "state", state: { state: "running", name, account: "you@example.com", proxy: `127.0.0.1:${port}` } });
});
createInterface({ input: process.stdin }).on("line", (line) => {
  const { id, method, target } = JSON.parse(line);
  if (method === "share") writeFileSync(fileOf(name), JSON.stringify({ port: Number(target.split(":")[1]), secret: SECRET } satisfies Shared));
  say({ id, result: method === "peers" ? peers() : null });
}).on("close", () => process.exit());
