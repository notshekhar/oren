import type { ProviderDriverKind, ServerProvider } from "@loop/contracts";
import { describe, expect, it } from "vitest";
import { commandMenuItems } from "./commandMenuItems";

const labels = (query: string, recentCommands: string[]) =>
  commandMenuItems({
    trigger: { kind: "slash-command", query, rangeStart: 0, rangeEnd: query.length + 1 },
    contextMentions: [],
    pathEntries: [],
    provider: "claude-code" as ProviderDriverKind,
    providerStatus: { slashCommands: [{ name: "review" }, { name: "init" }] } as unknown as ServerProvider,
    recentCommands,
  }).map((item) => item.label);

describe("the / menu's rows", () => {
  it("lead with the three picked last, each listed once, without ones this agent lacks", () => {
    expect(labels("", ["/init", "/gone", "/goal", "/model", "/clear"])).toEqual(["/init", "/goal", "/model", "/clear", "/attach", "/review"]);
  });

  it("follow the best match once something is typed", () => {
    expect(labels("re", ["/init"])[0]).toBe("/review");
  });
});
