import { expect, it } from "vitest";

import type { Machine } from "./machines";
import { machineTrouble, troubleShownAt } from "./machineTrouble";

const studio = (state: Machine["state"]): Machine => ({ id: "studio-id", name: "studio", host: "studio", state });

it("blames what is really in the way", () => {
  expect(machineTrouble(studio("online"), "running")).toBeNull();
  expect(machineTrouble(studio("offline"), "running")?.title).toBe("studio is offline");
  // The other machine may be fine: this one can't get to any.
  expect(machineTrouble(studio("offline"), "off")?.title).toBe("Tailscale is off on this computer");
  expect(machineTrouble(studio("offline"), "needs-login")?.cause).toBe("sign-in");
  expect(machineTrouble(studio("offline"), "starting")?.cause).toBe("connecting");
});

it("says nothing yet of what may be over in a moment", () => {
  const shownAt = (state: Machine["state"], tailscale: "running" | "off") => troubleShownAt(machineTrouble(studio(state), tailscale)!, 1_000);
  expect(shownAt("offline", "running")).toBe(6_000);
  expect(shownAt("connecting", "running")).toBe(6_000);
  expect(shownAt("refused", "running")).toBeNull();
  expect(shownAt("offline", "off")).toBeNull();
});
