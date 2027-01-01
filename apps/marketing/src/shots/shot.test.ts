import { expect, test } from "bun:test";
import { type Album, shot } from "./shot";

const press = { label: "Send", does: "send" };
const album: Album = {
  both: { size: { width: 800, height: 400 }, isWindow: true, spots: { send: { x: 200, y: 100, width: 80, height: 40 } } },
  "both-phone": { size: { width: 350, height: 500 }, isWindow: false, spots: { send: { x: 35, y: 50, width: 70, height: 50 } } },
  small: { size: { width: 350, height: 200 }, isWindow: false },
};
const draw = (name: string, isFirst = false): string => shot({ section: "s", album, name, alt: "A window", presses: { send: press }, isFirst });

test("each width has its own picture and its own place to press", () => {
  const markup = draw("both");
  expect(markup).toContain('srcset="shots/s/both-phone-dark.webp" width="350" height="500"');
  expect(markup).toContain('src="shots/s/both-light.webp" width="800" height="400"');
  expect(markup).toContain("left:25.00%;top:25.00%;width:10.00%;height:10.00%");
  expect(markup).toContain("left:10.00%;top:10.00%;width:20.00%;height:10.00%");
});

test("a picture without a phone's version is used on a phone too, and has only the buttons it shows", () => {
  const markup = draw("small");
  expect(markup).not.toContain("-phone-");
  expect(markup).not.toContain("<button");
});

test("only the first picture is fetched at once", () => {
  expect(draw("both")).toContain('loading="lazy"');
  expect(draw("both", true)).not.toContain('loading="lazy"');
});

test("a picture that wasn't taken is an error, not a hole in the page", () => {
  expect(() => draw("missing")).toThrow("No picture missing in s");
});
