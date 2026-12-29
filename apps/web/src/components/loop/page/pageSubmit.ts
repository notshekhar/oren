/**
 * A page's submit: its values go out as the person's next message, in the
 * shape a ```spec form's do. The page's own code asks for it, so the app
 * checks that the person was using the page just then.
 */
import { formatUiSubmission, type UiSubmission } from "@oren/genui/submission";
import { use, useMemo } from "react";

import { GenUiSubmitContext } from "../../chat/genui/genuiContext";

/** How long Chromium counts a click as recent: within it, one click could be passed off as several. */
const CLICK_LASTS_MS = 5000;

/** Whether the person has just clicked or typed in this frame. A click in a frame counts for the window around it too. */
export function isPersonUsing(frame: HTMLIFrameElement | null): boolean {
  return frame !== null && document.activeElement === frame && navigator.userActivation.isActive;
}

/** Lets one submission through per click. */
export function submitOncePerClick(
  send: (submission: UiSubmission) => void,
  now: () => number = () => performance.now(),
): (submission: UiSubmission) => void {
  let sentAt = -Infinity;
  return (submission) => {
    if (now() - sentAt < CLICK_LASTS_MS) return;
    sentAt = now();
    send(submission);
  };
}

export function useSubmitPage(title: string): (submission: UiSubmission) => void {
  const send = use(GenUiSubmitContext);
  return useMemo(() => submitOncePerClick((submission) => send?.(formatUiSubmission(title, submission))), [send, title]);
}
