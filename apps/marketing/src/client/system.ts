/** Which build fits the visitor's computer, as far as a browser can honestly tell. */
import type { BuildId } from "../site";

export interface Browser {
  readonly userAgent: string;
  readonly touchPoints: number;
  /** What Chromium tells on request: `arm` or `x86`. */
  readonly architecture?: string | undefined;
}

export type System = { readonly name: "Mac" | "Windows" | "Linux"; readonly build: BuildId | null } | { readonly name: "Other"; readonly build: null };

/** Windows on ARM runs the 64-bit build too, so there is one for all. */
const WINDOWS: System = { name: "Windows", build: "win32-x64" };

export function systemOf({ userAgent, touchPoints, architecture }: Browser): System {
  // An iPad says it is a Mac; a Mac has no touch screen.
  if (/Macintosh/.test(userAgent) && touchPoints < 2) {
    // Every Mac browser says "Intel", so without Chromium's answer the chip stays unknown.
    if (architecture === "arm") return { name: "Mac", build: "darwin-arm64" };
    return { name: "Mac", build: architecture === "x86" ? "darwin-x64" : null };
  }
  // 11 says it is 10; older ones can't run oren.
  if (/Windows NT 10/.test(userAgent)) return WINDOWS;
  if (/Linux/.test(userAgent) && !/Android|CrOS/.test(userAgent)) {
    if (architecture === "arm" || /aarch64|arm64/.test(userAgent)) return { name: "Linux", build: "linux-arm64" };
    return { name: "Linux", build: /x86_64/.test(userAgent) || architecture === "x86" ? "linux-x64" : null };
  }
  return { name: "Other", build: null };
}

interface ClientHints {
  getHighEntropyValues(names: readonly string[]): Promise<{ architecture?: string }>;
}

export async function readSystem(): Promise<System> {
  const hints = (navigator as Navigator & { userAgentData?: ClientHints }).userAgentData;
  const told = await hints?.getHighEntropyValues(["architecture"]).catch(() => undefined);
  return systemOf({ userAgent: navigator.userAgent, touchPoints: navigator.maxTouchPoints, architecture: told?.architecture });
}
