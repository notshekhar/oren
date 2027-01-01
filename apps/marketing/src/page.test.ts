import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { page } from "./page";

const markup = page("https://example.com/");

test("no value is missing from the markup", () => {
  expect(markup).not.toMatch(/undefined|\[object|NaN|="false" "/);
});

test("every link inside the page has somewhere to go", () => {
  const ids = new Set([...markup.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id));
  const links = [...markup.matchAll(/href="#([^"]+)"/g)].map(([, id]) => id);
  expect(links.length).toBeGreaterThan(0);
  expect(links.filter((id) => !ids.has(id))).toEqual([]);
});

test("share images use the full address once the site has one", () => {
  expect(markup).toContain('content="https://example.com/social.png"');
});

test("every picture on the page has been taken", () => {
  const pictures = [...markup.matchAll(/(?:src|srcset)="(shots\/[^"]+)"/g)].map(([, address]) => address!);
  expect(pictures.length).toBeGreaterThan(0);
  expect(pictures.filter((address) => !existsSync(join(import.meta.dir, "../public", address)))).toEqual([]);
});
