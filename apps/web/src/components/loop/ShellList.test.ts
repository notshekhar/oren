import { expect, it } from "vitest";
import type { BackgroundShell } from "../../loop/backgroundShells";
import { shellsInOrder } from "./ShellList";

const shell = (id: string, running: boolean): BackgroundShell => ({ id, command: id, startedAt: 0, running, exitCode: null });

it("running terminals come first, the newest on top of each kind", () => {
  const order = shellsInOrder([shell("a", true), shell("b", false), shell("c", true), shell("d", false)]);
  expect(order.map(({ id }) => id)).toEqual(["c", "a", "d", "b"]);
});
