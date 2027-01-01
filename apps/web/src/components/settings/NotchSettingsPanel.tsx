/** Settings → Notch: oren at the top of the screen (notch/). */
import { PanelTopIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { acceleratorOf, shownAccelerator } from "../../notch/accelerator";
import { loopNotch, type NotchSettings, type NotchSettingsView } from "../../notch/bridge";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";
import { reportSettingsError } from "./settingsErrors";
import { SettingsPageContainer, SettingsRow, SettingsSection } from "./settingsLayout";
import { searchableSetting } from "./settingsSearch";

/** Undefined until it is read; null where no app may place a window, and in a browser. */
function useNotchSettings(): NotchSettingsView | null | undefined {
  const [view, setView] = useState<NotchSettingsView | null | undefined>(() => (loopNotch() ? undefined : null));
  useEffect(() => {
    const notch = loopNotch();
    if (!notch) return;
    void notch.settings().then(setView);
    // An agent may change them too, through oren's settings tools.
    return notch.onSettings(setView);
  }, []);
  return view;
}

type Change = (changes: Partial<NotchSettings>) => void;

function ShortcutControl({ view: { settings, platform }, change }: { readonly view: NotchSettingsView; readonly change: Change }) {
  const [isListening, setListening] = useState(false);
  const shown = settings.shortcut ? shownAccelerator(settings.shortcut, platform) : "None";
  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={!settings.on}
        onClick={() => setListening(true)}
        onBlur={() => setListening(false)}
        onKeyDown={(event) => {
          if (!isListening) return;
          event.preventDefault();
          if (event.key === "Escape") return setListening(false);
          const shortcut = acceleratorOf(event.nativeEvent);
          if (!shortcut) return;
          change({ shortcut });
          setListening(false);
        }}
      >
        {isListening ? "Press the keys…" : shown}
      </Button>
      {settings.shortcut ? <Button size="sm" variant="ghost" disabled={!settings.on} onClick={() => change({ shortcut: "" })}>Remove</Button> : null}
    </div>
  );
}

function NotchSection({ view, change }: { readonly view: NotchSettingsView; readonly change: Change }) {
  const { settings, shortcutIsTaken, platform } = view;
  const isOff = !settings.on;
  const toggle = (name: "on" | "cards" | "hiddenFromSharing" | "menuBarIcon" | "stays" | "keepsRunning", label: string, off = isOff) => (
    <Switch aria-label={label} checked={settings[name]} disabled={off} onCheckedChange={(on) => change({ [name]: on })} />
  );
  return (
    <SettingsSection title="Notch" icon={<PanelTopIcon className="size-4" />}>
      <SettingsRow {...searchableSetting("notch")} description="Shows what your agents are doing at the top of the screen. Rest the pointer on it for the list, or drop a file on it." control={toggle("on", "Notch", false)} />
      <SettingsRow {...searchableSetting("notch-cards")} description="A card comes down when an agent asks something or is done, while you are in another app. It never takes your keyboard." control={toggle("cards", "Cards")} />
      <SettingsRow
        {...searchableSetting("notch-shortcut")}
        description="Opens a field for a new job from any app. Press it again to add what you copied."
        status={shortcutIsTaken && !isOff ? <span className="text-destructive">Another app has this one. Pick another.</span> : undefined}
        control={<ShortcutControl view={view} change={change} />}
      />
      <SettingsRow {...searchableSetting("notch-hidden")} description="Keeps it out of screen shares and recordings. Some recording apps show it all the same." control={toggle("hiddenFromSharing", "Hide it when I share my screen")} />
      {platform === "darwin" ? (
        <SettingsRow title="Icon in the menu bar" description="Opens the list with a click, and says how many agents wait for you. Hold Command and drag it to where you want it." control={toggle("menuBarIcon", "Icon in the menu bar")} />
      ) : (
        <>
          <SettingsRow title="Always there" description="Stays at the top of the screen while nothing happens, too." control={toggle("stays", "Always there")} />
          <SettingsRow title="Keep running when closed" description="Your agents go on when you close the window. oren's icon near the clock opens it again, or quits it." control={toggle("keepsRunning", "Keep running when closed")} />
        </>
      )}
    </SettingsSection>
  );
}

export function NotchSettingsPanel() {
  const view = useNotchSettings();
  const change: Change = (changes) => void loopNotch()?.save(changes).catch((cause: unknown) => reportSettingsError("Couldn't save the notch's settings", cause));
  return (
    <SettingsPageContainer>
      {view ? <NotchSection view={view} change={change} /> : null}
      {view === null ? <p className="px-4 py-3 text-sm text-muted-foreground">This needs the desktop app, on macOS, Windows, or Linux with X11.</p> : null}
    </SettingsPageContainer>
  );
}
