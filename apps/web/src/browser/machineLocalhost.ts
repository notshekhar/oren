import { isLoopbackHost } from "@loop/shared/preview";

import { machineIdOf } from "~/loop/machines";

/**
 * Whether only the browser panel reaches this page: it is on another machine's
 * localhost, and the system's browser would look for it on this computer.
 */
export function opensOnlyInPanel(environmentId: string | null | undefined, url: string): boolean {
  return (
    machineIdOf(environmentId) !== null &&
    URL.canParse(url) &&
    isLoopbackHost(new URL(url).hostname)
  );
}
