/** Has the desktop shell wear the chosen icon. Mounted once, at the root. */
import { useEffect } from "react";

import { useClientSettings, useClientSettingsHydrated } from "../hooks/useSettings";
import { useTheme } from "../hooks/useTheme";
import { appIconPicture, DEFAULT_APP_ICON } from "../lib/appIcons";

interface AppIconBridge {
  /** Null for the icon the app is built with. */
  setAppIcon(picture: string | null): Promise<void>;
}

const bridge = (): AppIconBridge | undefined => (window as { loop?: { appIcon?: AppIconBridge } }).loop?.appIcon;

export function AppIconSync() {
  const appIcon = useClientSettings((settings) => settings.appIcon);
  // Before this the settings are only defaults, which would flash oren's own icon.
  const hydrated = useClientSettingsHydrated();
  const { resolvedTheme } = useTheme();
  const picture = appIconPicture(appIcon, resolvedTheme);
  useEffect(() => {
    if (!hydrated) return;
    void bridge()
      ?.setAppIcon(picture === DEFAULT_APP_ICON ? null : picture)
      .catch((cause: unknown) => console.warn("[app icon] could not change", cause));
  }, [hydrated, picture]);
  return null;
}
