import { expect, it } from "vitest";

import { plainError } from "./plainError";

it("says what an agent's raw error means", () => {
  const limited = "This account hit its rate limit. Try again in a little while.";
  expect(plainError("Internal error: API Error: Request rejected (429) · All credentials for model claude-opus-5-6 are cooling down (last error: rate_limit_error: This request would exceed your account's rate limit.)")).toBe(limited);
  // Refused for want of a login, but only because every login is limited.
  expect(plainError("Internal error: API Error: 503 auth_unavailable: no auth available (last upstream error: rate_limit_error: …)")).toBe(limited);
  expect(plainError("Authentication required")).toContain("isn't signed in");
  expect(plainError("Internal error: OpenCode server is unavailable")).toContain("busy or down");
  expect(plainError("API Error: 529 Overloaded")).toContain("busy or down");
});

it("keeps the words of an error it doesn't know, or that is already plain", () => {
  expect(plainError("You're out of credit. Add some to go on.")).toBe("You're out of credit. Add some to go on.");
  expect(plainError("Internal error: The file has 429 lines")).toBe("The file has 429 lines");
  expect(plainError("Error: ")).toBe("Error: ");
});
