/** Prompts that join a running one, as Antigravity 1.6.4 answered them on 2026-12-28. */
import { describe, expect, test } from "bun:test";
import type { PromptResponse } from "@agentclientprotocol/sdk";

import { JoinedPrompts } from "./joinedPrompts.js";

const answer = (inputTokens: number, outputTokens: number, thoughtTokens: number) => ({
  stopReason: "end_turn" as const,
  usage: { inputTokens, outputTokens, thoughtTokens, totalTokens: inputTokens + outputTokens },
});

function pending() {
  const { promise, resolve, reject } = Promise.withResolvers<PromptResponse>();
  return { send: () => promise, resolve, reject };
}

describe("joined prompts", () => {
  test("a joined prompt keeps the turn open until both settle, and its tokens count", async () => {
    const prompts = new JoinedPrompts();
    const [first, second] = [pending(), pending()];
    let over = false;
    const turn = prompts.prompt("s", first.send).then((response) => ((over = true), response));
    const joined = prompts.join("s", second.send);
    first.resolve(answer(12170, 91, 45));
    await Bun.sleep(1);
    expect(over).toBe(false);
    second.resolve(answer(12402, 109, 60));
    expect(await joined).toBe("injected");
    expect(await turn).toMatchObject({ usage: { inputTokens: 24572, outputTokens: 200, thoughtTokens: 105, totalTokens: 24772 } });
  });

  test("a prompt the agent refuses is handed back, and the turn still ends", async () => {
    const prompts = new JoinedPrompts();
    const [first, second] = [pending(), pending()];
    const turn = prompts.prompt("s", first.send);
    const joined = prompts.join("s", second.send);
    second.reject(new Error("no"));
    await expect(joined).rejects.toThrow("no");
    first.resolve(answer(1, 1, 0));
    expect((await turn).stopReason).toBe("end_turn");
  });

  test("nothing joins a prompt that is stopping or over", async () => {
    const prompts = new JoinedPrompts();
    const first = pending();
    expect(await prompts.join("s", first.send)).toBe("promptRequired");
    const turn = prompts.prompt("s", first.send);
    prompts.stop("s");
    expect(await prompts.join("s", first.send)).toBe("promptRequired");
    expect(await prompts.whenStopped("s", 5)).toBe(false);
    first.resolve({ stopReason: "cancelled" });
    expect(await prompts.whenStopped("s", 1000)).toBe(true);
    await turn;
  });
});
