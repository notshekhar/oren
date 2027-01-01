/**
 * A page an agent wrote, running in a frame of its own. The frame shares
 * nothing with the app: the page has an origin of its own, no network, and
 * talks to oren only through the few messages in `@oren/genui/page`.
 */
import { PAGE_ESCAPE_MESSAGE, PAGE_LINK_MESSAGE, PAGE_SUBMIT_MESSAGE, PAGE_THEME_MESSAGE, pageThemeHash, readPageMessage } from "@oren/genui/page";
import type { UiSubmission } from "@oren/genui/submission";
import { useEffect, useRef, useState } from "react";
import { useEffectEvent } from "~/hooks/useEffectEvent";

import { heightFollower, keepPageHeight, lastPageHeight } from "./pageHeight";
import { isPersonUsing } from "./pageSubmit";
import { usePageTheme } from "./pageTheme";

export interface PageFrameProps {
  /** Where it is served from, without a theme. */
  readonly url: string;
  readonly title: string;
  readonly onLink: (url: string) => void;
  readonly onSubmit: (submission: UiSubmission) => void;
  readonly onEscape?: (() => void) | undefined;
}

export function PageFrame({ url, title, onLink, onSubmit, onEscape }: PageFrameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const theme = usePageTheme();
  // The address keeps the theme it opened with: a new one would load the page again and lose what was done in it.
  const [src] = useState(() => url + pageThemeHash(theme));
  const [height, setHeight] = useState(() => lastPageHeight(url));
  const [follow] = useState(heightFollower);

  const sendTheme = () => frame.current?.contentWindow?.postMessage({ type: PAGE_THEME_MESSAGE, theme }, "*");
  const onThemeChanged = useEffectEvent(sendTheme);
  useEffect(() => onThemeChanged(), [theme]);

  const onMessage = useEffectEvent((event: MessageEvent) => {
    if (event.source !== frame.current?.contentWindow) return;
    const message = readPageMessage(event.data);
    if (!message) return;
    if (message.type === PAGE_LINK_MESSAGE) return onLink(message.url);
    if (message.type === PAGE_ESCAPE_MESSAGE) return onEscape?.();
    if (message.type === PAGE_SUBMIT_MESSAGE) {
      if (isPersonUsing(frame.current)) onSubmit(message.submission);
      return;
    }
    const next = follow(message.height, message.width);
    keepPageHeight(url, next);
    setHeight(next);
  });
  useEffect(() => {
    const listen = (event: MessageEvent) => onMessage(event);
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);

  return (
    <iframe
      className="block w-full border-0"
      onLoad={sendTheme}
      ref={frame}
      referrerPolicy="no-referrer"
      sandbox="allow-scripts allow-forms"
      src={src}
      style={{ height }}
      title={title}
    />
  );
}
