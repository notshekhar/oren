import { ModelSelection } from "@loop/contracts";
import * as Schema from "effect/Schema";
import { describe, expect, it } from "vitest";
import { selectionFromChoices } from "./threadChoices";

describe("a thread's saved picks as its model selection", () => {
  // The thread list passes through the schema on its way to the composer, which
  // takes an agent's change over only while it can still tell it is one.
  it("still says an agent made them after the contracts' round trip", () => {
    const selection = selectionFromChoices({ model: "claude-code/haiku", options: [], setByAgent: true });
    const decoded = Schema.decodeUnknownSync(ModelSelection)(selection);
    expect(decoded.setByAgent).toBe(true);
    expect(Schema.encodeUnknownSync(ModelSelection)(decoded)).toMatchObject({ setByAgent: true });
  });

  it("says nothing about it for the person's own", () => {
    expect(selectionFromChoices({ model: "claude-code/haiku", options: [] })).not.toHaveProperty("setByAgent");
  });
});
