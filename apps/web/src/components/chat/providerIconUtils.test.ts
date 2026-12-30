import { describe, expect, it } from "vitest";

import { OpenAiIcon } from "../LoopProviderIcons";
import { toInstanceId } from "../../loop/handlers/ids";
import { providerPresentation } from "../../loop/providers";
import { modelNameWithinAgent, providerIconFor } from "./providerIconUtils";

describe("provider marks", () => {
  it("draws ChatGPT-plan sign-in with OpenAI's mark and calls it ChatGPT", () => {
    // Without a catalog entry it fell back to an "OC" lettermark labelled
    // "Openai Chatgpt" in the model picker and settings.
    expect(providerIconFor(toInstanceId("openai-chatgpt") as never)).toBe(OpenAiIcon);
    expect(providerPresentation("openai-chatgpt").label).toBe("ChatGPT");
  });
});

it("a model's name leaves out the agent standing beside it, whichever account it is", () => {
  expect(modelNameWithinAgent({ slug: "opus", name: "Claude Code · Work · Opus" }, "Claude Code · Work")).toBe("Opus");
  expect(modelNameWithinAgent({ slug: "opus", name: "Opus · fast" }, "Claude Code")).toBe("Opus · fast");
});
