/** Inside a page that oren shows in a frame. Such a page is a target of its own, which the window can't reach into. */
import type { App, Box } from "./app";
import { boxOf, scaled } from "./hand";
import { DEBUG_PORT } from "./places";

interface Target {
  readonly url: string;
  readonly webSocketDebuggerUrl: string;
}

async function runIn({ webSocketDebuggerUrl }: Target, expression: string): Promise<any> {
  const socket = new WebSocket(webSocketDebuggerUrl);
  await new Promise((resolve) => (socket.onopen = resolve));
  const reply = new Promise<string>((resolve) => (socket.onmessage = ({ data }) => resolve(String(data))));
  socket.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true, userGesture: true } }));
  const { result } = JSON.parse(await reply);
  socket.close();
  return result?.result.value;
}

/** Of two frames with the same page, a small preview and the real one, the width tells which is which. */
async function targetOf(app: App, frame: string): Promise<Target> {
  await boxOf(app, frame);
  const [address, width] = await app.run(`[(${frame}).src, (${frame}).getBoundingClientRect().width]`);
  const targets = (await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json()) as readonly Target[];
  for (const target of targets.filter(({ url }) => url === address)) {
    if (Math.abs((await runIn(target, "innerWidth")) - width) < 2) return target;
  }
  throw new Error(`No page ${address} is ${width} wide`);
}

/** Where they are in the window. `frame` finds the frame there. */
export async function buttonsInside(app: App, frame: string): Promise<readonly Box[]> {
  const { x, y } = await boxOf(app, frame);
  const inside: Box[] = await runIn(await targetOf(app, frame), `[...document.querySelectorAll("button")].map((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return { x, y, width, height }; })`);
  const zoom = await app.zoom();
  return inside.map((box) => scaled(box, zoom)).map((box) => ({ ...box, x: x + box.x, y: y + box.y }));
}

/** oren takes an answer from a page only when the person is in it. */
export async function pressInside(app: App, frame: string, index: number): Promise<void> {
  const target = await targetOf(app, frame);
  await app.run(`(${frame}).focus()`, { userGesture: true });
  await runIn(target, `document.querySelectorAll("button")[${index}].click()`);
}

/** Leaves out the parts (`selector`) that begin above `line`, a height in the window's own pixels, so the page starts with something whole. */
export async function startWholeInside(app: App, frame: string, selector: string, line: number): Promise<void> {
  const target = await targetOf(app, frame);
  const top: number = await app.run(`(${frame}).getBoundingClientRect().top`);
  await runIn(target, `document.querySelectorAll(${JSON.stringify(selector)}).forEach((e) => { e.style.visibility = e.getBoundingClientRect().top < ${line - top} ? "hidden" : ""; })`);
}
