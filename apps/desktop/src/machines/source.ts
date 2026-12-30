import type { Duplex } from "node:stream";

/**
 * A machine as something to show content from: this one (`null`) or another.
 *
 * What the window loads by address (images, pages in the chat, mini apps, the
 * browser panel) isn't a call, so the renderer's route.ts can't send it to the
 * right machine. Whatever serves an address is given a `SourceOn` and nothing
 * else to read with, so it has to say which machine, and has one way to it for
 * this machine and the others.
 */
export interface MachineSource {
  /** A method of that machine's oren core. */
  call(method: string, params: unknown): Promise<unknown>;
  /** An image's or a page's bytes; null when there is no such file. */
  readFile(path: string): Promise<Uint8Array | null>;
  /** A connection to a port of that machine's own localhost. */
  connect(port: number): Promise<Duplex>;
}

export type SourceOn = (machineId: string | null) => MachineSource;

/** Bytes in a core's answer: as they are from this machine, `$bytes` from another (protocol.ts `encodeFrame`). */
export function bytesOf(value: unknown): Uint8Array | null {
  if (value instanceof Uint8Array) return value;
  const { $bytes } = (value ?? {}) as { $bytes?: unknown };
  return typeof $bytes === "string" ? Buffer.from($bytes, "base64") : null;
}
