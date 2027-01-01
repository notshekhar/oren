/**
 * An app's page, live. It has the origin of its own address, no other app's
 * and not oren's, and no network but its own actions
 * (desktop: window/appProtocol.ts).
 */
import { APP_DATA_MESSAGE, APP_DRAWN_MESSAGE } from "@oren/genui/app";
import { PAGE_LINK_MESSAGE, PAGE_THEME_MESSAGE, pageThemeHash, readPageMessage } from "@oren/genui/page";
import { useEffect, useRef, useState } from "react";
import { useEffectEvent } from "~/hooks/useEffectEvent";

import { useAppDataChange } from "../../loop/miniApps";
import { isPersonUsing } from "../loop/page/pageSubmit";
import { usePageTheme } from "../loop/page/pageTheme";

export function AppFrame(props: {
  readonly appId: string;
  readonly environmentId: string | null;
  readonly url: string;
  readonly title: string;
  readonly onLink: (url: string) => void;
  readonly onLoad: () => void;
  /** It shows what it read first. */
  readonly onDrawn: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const theme = usePageTheme();
  // The address keeps the theme it opened with: a new one would load the page again and lose what was done in it.
  const [src] = useState(() => props.url + pageThemeHash(theme));

  const send = (message: Readonly<Record<string, unknown>>) => frame.current?.contentWindow?.postMessage(message, "*");
  const sendTheme = () => send({ type: PAGE_THEME_MESSAGE, theme });
  const onThemeChanged = useEffectEvent(sendTheme);
  useEffect(() => onThemeChanged(), [theme]);

  useAppDataChange(props.appId, props.environmentId, ({ page }) => send({ type: APP_DATA_MESSAGE, page }));

  const onMessage = useEffectEvent((event: MessageEvent) => {
    if (event.source !== frame.current?.contentWindow) return;
    if ((event.data as { type?: unknown } | null)?.type === APP_DRAWN_MESSAGE) props.onDrawn();
    const message = readPageMessage(event.data);
    // An address can carry what the app knows, so it opens only when the person clicked.
    if (message?.type === PAGE_LINK_MESSAGE && isPersonUsing(frame.current)) props.onLink(message.url);
  });
  useEffect(() => {
    const listen = (event: MessageEvent) => onMessage(event);
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);

  return (
    <iframe
      className="absolute inset-0 size-full border-0"
      onLoad={() => {
        sendTheme();
        props.onLoad();
      }}
      ref={frame}
      referrerPolicy="no-referrer"
      sandbox="allow-scripts allow-forms allow-same-origin"
      src={src}
      title={props.title}
    />
  );
}
