/** What the teapot project has besides code: a small database and a kettle that answers. */
import { Database } from "bun:sqlite";
import { join } from "node:path";
import { TEAPOT } from "../places";

export const TEAPOT_DATABASE = join(TEAPOT, "teapot.db");

const BREWS = [
  ["oolong", "for the meeting", 2, 90, 180], ["green", null, 1, 80, 120], ["black", "visitors", 4, 96, 240], ["black", "forgot about it", 1, 96, 600],
  ["white", null, 2, 75, 150], ["green", "second one", 1, 80, 120], ["oolong", null, 1, 90, 180], ["black", "it rained", 3, 96, 240],
] as const;

export function makeDatabase(): void {
  const database = new Database(TEAPOT_DATABASE, { create: true });
  database.run("CREATE TABLE brews (id INTEGER PRIMARY KEY, tea TEXT NOT NULL, note TEXT, cups INTEGER NOT NULL, degrees INTEGER NOT NULL, steep INTEGER NOT NULL)");
  database.run("CREATE TABLE kettles (id INTEGER PRIMARY KEY, name TEXT, litres REAL)");
  database.run("CREATE TABLE complaints (id INTEGER PRIMARY KEY, brew_id INTEGER REFERENCES brews(id), text TEXT)");
  const add = database.prepare("INSERT INTO brews (tea, note, cups, degrees, steep) VALUES (?, ?, ?, ?, ?)");
  for (const brew of BREWS) add.run(...brew);
  database.close();
}

const KETTLE_PORT = 4180;
export const KETTLE = `http://127.0.0.1:${KETTLE_PORT}`;

export const startKettle = () => Bun.serve({
  hostname: "127.0.0.1", port: KETTLE_PORT,
  routes: { "/coffee": () => Response.json({ error: "I'm a teapot", try: "/brews", kettle: "on" }, { status: 418 }) },
  fetch: () => new Response("Not here", { status: 404 }),
});

/** What the API panel has, in the order it is listed. */
export const REQUESTS = [["Ask for coffee", "GET", "/coffee"], ["What is brewing", "GET", "/brews"], ["Warm the pot", "PATCH", "/kettle"]] as const;

/** Enough of them for a terminal to show. */
export const addTests = (): Promise<number> => Bun.write(join(TEAPOT, "test/kettle.test.ts"), `import { expect, test } from "bun:test";
import { DRINKABLE, isBoiling, keepWarm } from "../src/kettle";

const kettle = (degrees: number) => ({ degrees, litres: 1 });

test("boils at a hundred", () => expect(isBoiling(kettle(100))).toBe(true));
test("doesn't boil when watched", () => expect(isBoiling(kettle(99))).toBe(false));
test("keeps tea warm", () => {
  const cold = kettle(DRINKABLE - 1);
  keepWarm(cold);
  expect(cold.degrees).toBe(DRINKABLE);
});
test("lets hot tea be", () => {
  const hot = kettle(80);
  keepWarm(hot);
  expect(hot.degrees).toBe(80);
});
`);
