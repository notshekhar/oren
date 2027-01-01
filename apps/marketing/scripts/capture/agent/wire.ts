/** ACP's side of the pipe: one JSON message to a line. */
export interface Message {
  readonly id?: number;
  readonly method?: string;
  readonly params?: any;
  readonly result?: any;
}

export const write = (message: object): void => void process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);

let lastId = 0;
export const nextId = (): number => ++lastId;

const waiting = new Map<number, (result: any) => void>();

/** Asks oren, and through it perhaps the person. */
export function request(method: string, params: object): Promise<any> {
  const id = nextId();
  write({ id, method, params });
  return new Promise((resolve) => waiting.set(id, resolve));
}

export const receive = ({ id, result }: Message): void => void (id !== undefined && waiting.get(id)?.(result));
