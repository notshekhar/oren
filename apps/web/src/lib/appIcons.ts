/**
 * The icons oren can wear in the Dock, chosen in Settings → Appearance. Their
 * pictures are in public/app-icons, where the desktop shell reads the same
 * files (apps/desktop/src/window/appIcon.ts).
 */
export interface AppIcon {
  readonly id: string;
  readonly name: string;
  /** Drawn once for the dark theme and once for the light one. */
  readonly themed?: true;
}

/** The icon the app itself is built with. */
export const DEFAULT_APP_ICON = "default";

export const APP_ICONS: readonly AppIcon[] = [
  { id: DEFAULT_APP_ICON, name: "Brush" },
  { id: "classic", name: "Classic" },
  { id: "pixel-o", name: "Pixel" },
  { id: "o-night", name: "Night" },
  { id: "o-sky", name: "Sky" },
  { id: "o-friend", name: "Friend" },
  { id: "o-cat", name: "Cat" },
  { id: "cloth-dissolve", name: "Dissolve", themed: true },
  { id: "prompt-paper", name: "Prompt" },
  { id: "prompt-orange", name: "Terminal" },
  { id: "keycap", name: "Keycap" },
  { id: "key-dawn", name: "Dawn" },
  { id: "key-sunset", name: "Sunset" },
  { id: "key-orange", name: "Orange" },
  { id: "key-square", name: "Square key" },
  { id: "threads-sky", name: "Threads" },
  { id: "orbit-glow", name: "Orbit glow", themed: true },
  { id: "orbit-apart", name: "Orbit", themed: true },
  { id: "orbit-single", name: "One moon", themed: true },
  { id: "orbit-three", name: "Three moons", themed: true },
  { id: "orbit-wakes", name: "Wakes", themed: true },
  { id: "orbit-painted", name: "Painted orbit", themed: true },
];

/** The picture's file name without its ending. An icon this oren doesn't have is the default. */
export function appIconPicture(id: string, theme: "light" | "dark"): string {
  const icon = APP_ICONS.find((candidate) => candidate.id === id);
  if (!icon) return DEFAULT_APP_ICON;
  return icon.themed ? `${icon.id}-${theme}` : icon.id;
}
