import { describe, expect, it } from "vitest";

import { scopeThreadRef } from "@loop/runtime/environment";
import { EnvironmentId, ThreadId } from "@loop/contracts";

import { migratePersistedRightPanelState, selectActiveRightPanelSurface, useRightPanelStore } from "~/rightPanelStore";
import type { MiniApp } from "@oren/genui/app";
import { withApp } from "../../loop/miniApps";
import { actionLabel } from "./AppRunRow";
import { savedAppOf } from "./appToolCall";

const ID = "0b1c2d3e-0000-4000-8000-0123456789ab";
const ANSWER = `{"id":"${ID}","name":"Sips","version":3,"actions":["add"]}\n\nThe person sees it as a card they can open.`;
const finished = (output: string) => ({ output, isPartial: false, isError: false });

describe("savedAppOf", () => {
  it("finds the app however the agent's adapter hands the answer on", () => {
    const saved = { id: ID, version: 3 };
    const list = JSON.stringify([{ type: "text", text: ANSWER }]);
    for (const output of [ANSWER, `\`\`\`\n${ANSWER}\n\`\`\``, list, JSON.stringify({ content: list })]) expect(savedAppOf(finished(output))).toEqual(saved);
  });

  it("finds none in a call that isn't done or didn't work", () => {
    expect(savedAppOf({ ...finished(ANSWER), isPartial: true })).toBeNull();
    expect(savedAppOf({ ...finished(ANSWER), isError: true })).toBeNull();
    expect(savedAppOf(finished("Not saved. The page has errors"))).toBeNull();
  });
});

it("an app has one tab, which takes up its new name and is there after a restart", () => {
  const thread = scopeThreadRef(EnvironmentId.make("e"), ThreadId.make("t"));
  const { openApp } = useRightPanelStore.getState();
  openApp(thread, { id: ID, name: "Sips", icon: "cup", color: "orange" });
  openApp(thread, { id: ID, name: "Drinks", icon: "coffee", color: "blue" });
  const { byThreadKey } = migratePersistedRightPanelState(JSON.parse(JSON.stringify(useRightPanelStore.getState())));
  expect(Object.values(byThreadKey)[0]?.surfaces).toHaveLength(1);
  expect(selectActiveRightPanelSurface(byThreadKey, thread)).toMatchObject({ kind: "app", resourceId: ID, name: "Drinks", icon: "coffee" });
});

it("the list takes up a new app and a changed one, the last changed first", () => {
  const app = (id: string, updatedAt: number, name = id) => ({ id, updatedAt, name }) as MiniApp;
  const apps = withApp(withApp([app("a", 2), app("b", 1)], app("c", 3)), app("b", 4, "Better b"));
  expect(apps.map(({ name }) => name)).toEqual(["Better b", "c", "a"]);
});

it("an action reads like words", () => {
  expect(["add_drink", "addDrink", ""].map(actionLabel)).toEqual(["add drink", "add drink", "what it can do"]);
});
