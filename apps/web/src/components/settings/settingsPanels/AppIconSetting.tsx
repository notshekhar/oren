import { useClientSettings, useUpdateClientSettings } from "../../../hooks/useSettings";
import { useTheme } from "../../../hooks/useTheme";
import { APP_ICONS, type AppIcon, appIconPicture, DEFAULT_APP_ICON } from "../../../lib/appIcons";
import { cn } from "../../../lib/utils";
import { SettingResetButton, SettingsRow } from "../settingsLayout";
import { searchableSetting } from "../settingsSearch";

function IconChoice({
  icon,
  theme,
  selected,
  onChoose,
}: {
  readonly icon: AppIcon;
  readonly theme: "light" | "dark";
  readonly selected: boolean;
  readonly onChoose: () => void;
}) {
  return (
    <button
      aria-checked={selected}
      className={cn(
        "flex cursor-pointer flex-col items-center gap-1 rounded-lg px-1 pt-2 pb-1.5 text-muted-foreground text-xs outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring",
        selected && "bg-accent text-foreground ring-1 ring-foreground/25 hover:bg-accent",
      )}
      onClick={onChoose}
      role="radio"
      type="button"
    >
      <span className="relative size-14">
        <img alt="" className="size-full" draggable={false} src={`/app-icons/${appIconPicture(icon.id, theme)}.png`} />
        {/* The tile's edge inside its picture, or a black one is lost on a dark page. */}
        <span aria-hidden className="absolute inset-[9.8%] rounded-[23%] ring-1 ring-foreground/12 ring-inset" />
      </span>
      <span className="max-w-full truncate">{icon.name}</span>
    </button>
  );
}

export function AppIconSetting() {
  const appIcon = useClientSettings((settings) => settings.appIcon);
  const updateSettings = useUpdateClientSettings();
  const { resolvedTheme } = useTheme();
  return (
    <SettingsRow
      {...searchableSetting("app-icon")}
      description="The icon oren wears while it is open. Some change with the light and dark theme."
      resetAction={
        appIcon !== DEFAULT_APP_ICON ? (
          <SettingResetButton label="app icon" onClick={() => updateSettings({ appIcon: DEFAULT_APP_ICON })} />
        ) : null
      }
    >
      <div aria-label="App icon" className="mt-3 mb-2 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1" role="radiogroup">
        {APP_ICONS.map((icon) => (
          <IconChoice
            icon={icon}
            key={icon.id}
            onChoose={() => updateSettings({ appIcon: icon.id })}
            selected={icon.id === appIcon}
            theme={resolvedTheme}
          />
        ))}
      </div>
    </SettingsRow>
  );
}
