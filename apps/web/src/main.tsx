import "./storageMigration";
import React from "react";
import ReactDOM from "react-dom/client";
import { createHashHistory, createBrowserHistory } from "@tanstack/react-router";

import "@fontsource-variable/dm-sans/index.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./index.css";
import "./themes/registerSyntaxThemes";

import { ThreadId } from "@loop/contracts";
import { isElectron, ownsWindowChrome } from "./env";
import { getRouter } from "./router";
import {
  syncDocumentElectronPlatformClasses,
  syncDocumentWindowControlsOverlayClass,
} from "./lib/windowControlsOverlay";
import { AppRoot } from "./AppRoot";
import { installSelectionShimmer } from "./lib/selectionShimmer";
import { installZoom } from "./lib/zoom";
import { installUnseenThreads } from "./lib/unseenThreads";
import { loopWindow } from "./loop/transport";
import { connectNotch } from "./notch/ownWindow";
import { useRightPanelStore } from "./rightPanelStore";
import { clientThreadIdFor } from "./loop/handlers/dispatch";
import { environmentOfThread } from "./state/entities";
import { installAppActivity } from "./lib/appActivity";
import { installSteppedMotion } from "./lib/steppedMotion";
import { guardEmbeddedPages } from "./lib/embeddedPages";

// Electron loads the app from a file-backed shell, so hash history avoids path resolution issues.
const history = isElectron ? createHashHistory() : createBrowserHistory();

const router = getRouter(history);

installAppActivity();
installSteppedMotion();

if (ownsWindowChrome) {
  syncDocumentElectronPlatformClasses(navigator.platform);
  syncDocumentWindowControlsOverlayClass();
}

guardEmbeddedPages();
installZoom();
installSelectionShimmer();
const onNavigate = (listener: (path: string) => void) => history.subscribe(({ location }) => listener(location.pathname));
installUnseenThreads(onNavigate);
connectNotch(onNavigate);

// A notification or the notch was clicked (desktop shell): open its thread.
loopWindow()?.onOpenSession?.((sessionId, onChanges) => {
  const threadId = ThreadId.make(clientThreadIdFor(sessionId));
  const environmentId = environmentOfThread(threadId);
  if (onChanges) useRightPanelStore.getState().open({ environmentId, threadId }, "diff");
  void router.navigate({ to: "/$environmentId/$threadId", params: { environmentId, threadId } });
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AppRoot router={router} />
  </React.StrictMode>,
);
