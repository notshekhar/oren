/** Calls oren's own tools as any agent does: over the server that every session is given. */
import { connect } from "node:net";
import { createInterface } from "node:readline";

/** What oren calls its own server. */
export const OREN_SERVER = "oren";

export interface McpServer {
  readonly name: string;
  readonly env: readonly { readonly name: string; readonly value: string }[];
}

/** The program oren hands out only carries lines between an agent and this socket, so this talks to it directly. */
export function callOren(server: McpServer, name: string, args: object): Promise<string> {
  const valueOf = (key: string) => server.env.find((entry) => entry.name === key)?.value ?? "";
  const socket = connect(valueOf("OREN_MCP_SOCKET"));
  const say = (message: object) => socket.write(`${JSON.stringify(message)}\n`);
  return new Promise((resolve, reject) => {
    socket.on("error", reject);
    socket.on("connect", () => {
      say({ token: valueOf("OREN_MCP_TOKEN") });
      say({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
    });
    createInterface({ input: socket }).on("line", (line) => {
      socket.end();
      const { result, error } = JSON.parse(line);
      const text = (result?.content ?? []).flatMap((part: { text?: string }) => part.text ?? []).join("\n");
      if (error || result.isError) reject(new Error(`${name}: ${error?.message ?? text}`));
      else resolve(text);
    });
  });
}
