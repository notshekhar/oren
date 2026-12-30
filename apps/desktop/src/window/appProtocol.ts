/** Mini apps' pages, on `oren-app://<app id>/`, or `<app id>.<machine id>` for one on another machine. There is no port, so no other program and no website can reach an app. */
import { APP_SCHEME } from "@oren/genui/app";
import { protocol, type CustomScheme } from "electron";

import type { SourceOn } from "../machines/source.js";
import { answerAppRequest } from "../miniApps/appServer.js";

/**
 * Registered with the renderer's scheme: Electron takes all privileged schemes
 * in one call. Without `corsEnabled`, no page can read from another address here.
 */
export const APP_SCHEME_PRIVILEGES: CustomScheme = {
  scheme: APP_SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true },
};

/** Call once the app is ready. */
export function handleAppScheme(sourceOn: SourceOn): void {
  protocol.handle(APP_SCHEME, (request) => answerAppRequest(sourceOn, request));
}
