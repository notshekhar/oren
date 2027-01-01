import { expect, test } from "bun:test";
import { join } from "node:path";
import { TONES } from "./brush";
import { logo } from "./ring";

test("the brush, at the logo's size, paints oren's logo", async () => {
  const drawn = await Bun.file(join(import.meta.dir, "../../public/mark.svg")).text();
  const pixels = [...drawn.matchAll(/x="(\d+)" y="(\d+)" width="1" height="1" fill="(#\w+)"/g)].map(([, x, y, colour]) => `${x},${y} ${colour}`);
  expect(logo.dabs.map(({ x, y, tone }) => `${x},${y} ${TONES[tone]}`)).toEqual(pixels);
});
