import { expect, test } from "bun:test";
import { systemOf } from "./system";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";
const LINUX = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36";

test("a Mac's chip is only named when the browser really tells it", () => {
  expect(systemOf({ userAgent: MAC, touchPoints: 0, architecture: "arm" }).build).toBe("darwin-arm64");
  expect(systemOf({ userAgent: MAC, touchPoints: 0, architecture: "x86" }).build).toBe("darwin-x64");
  expect(systemOf({ userAgent: MAC, touchPoints: 0 })).toEqual({ name: "Mac", build: null });
});

test("Linux goes by its own user agent, and by the hint when there is one", () => {
  expect(systemOf({ userAgent: LINUX, touchPoints: 0 }).build).toBe("linux-x64");
  expect(systemOf({ userAgent: LINUX, touchPoints: 0, architecture: "arm" }).build).toBe("linux-arm64");
  expect(systemOf({ userAgent: "Mozilla/5.0 (X11; Linux aarch64)", touchPoints: 0 }).build).toBe("linux-arm64");
});

test("Windows gets the one installer, on ARM too", () => {
  for (const architecture of ["x86", "arm", undefined]) {
    expect(systemOf({ userAgent: WINDOWS, touchPoints: 10, architecture })).toEqual({ name: "Windows", build: "win32-x64" });
  }
});

test("iPads, phones, Chromebooks and old Windows get no build", () => {
  for (const [userAgent, touchPoints] of [[MAC, 5], ["Mozilla/5.0 (Linux; Android 16; Pixel)", 5], ["Mozilla/5.0 (X11; CrOS x86_64)", 0], ["Mozilla/5.0 (Windows NT 6.1; Win64; x64)", 0]] as const) {
    expect(systemOf({ userAgent, touchPoints }).name).toBe("Other");
  }
});
