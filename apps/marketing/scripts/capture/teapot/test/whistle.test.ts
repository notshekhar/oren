import { expect, test } from "bun:test";
import { whistle } from "../src/whistle";

test("rings when the water boils", () => {
  let rings = 0;
  whistle({ bell: { ring: () => rings++ }, degrees: 100, litres: 1 });
  expect(rings).toBe(1);
});
