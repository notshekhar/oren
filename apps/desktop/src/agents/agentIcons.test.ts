import { expect, test } from "bun:test";

import { openStore } from "../store/index.js";
import { keepAgentIcons } from "./agentIcons.js";
import { listAgents, recordInstall } from "./registry.js";

const URL_A = "https://icons.test/a.svg";
const SVG = '<svg viewBox="0 0 16 16"><path d="M0 0h16v16z"/></svg>';

function withAgent() {
  const { settings } = openStore(":memory:");
  recordInstall(settings, "a", {
    registryId: "a", version: "1", distribution: "npx", command: "/a", args: [], env: {}, node: false, installedAt: 0, name: "A", icon: URL_A,
  });
  return { settings, icon: () => listAgents(settings).find(({ id }) => id === "a")!.icon };
}

const answering = (...answers: (Response | Error)[]) => {
  let calls = 0;
  const fetch = (async () => {
    const answer = answers[calls++] ?? new Error("offline");
    if (answer instanceof Error) throw answer;
    return answer;
  }) as unknown as typeof globalThis.fetch;
  return { fetch, wait: async () => {}, calls: () => calls };
};

test("a registry agent's icon comes from oren's own data once fetched, also after a failed try, and is fetched once", async () => {
  const { settings, icon } = withAgent();
  expect(icon()).toBe(URL_A);
  // Offline, then a network's sign-in page, then the icon.
  const net = answering(new Error("offline"), new Response("<html>Sign in</html>"), new Response(SVG));
  expect(await keepAgentIcons(settings, [URL_A], net)).toBe(true);
  expect(icon()).toBe(`data:image/svg+xml;base64,${Buffer.from(SVG).toString("base64")}`);
  expect(await keepAgentIcons(settings, [URL_A], net)).toBe(false);
  expect(net.calls()).toBe(3);
});

test("an icon that can't be had leaves its web address", async () => {
  const { settings, icon } = withAgent();
  expect(await keepAgentIcons(settings, [URL_A], answering())).toBe(false);
  expect(icon()).toBe(URL_A);
});
