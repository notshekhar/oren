/**
 * What both ends of a mini app agree on: the desktop, which runs it and
 * serves its page on a scheme of its own, and the renderer, which frames the
 * page and draws the app's icon.
 *
 * Runtime-import-free: the renderer imports it.
 */

/** Each app is its own host here, so its page has an origin no other app shares. */
export const APP_SCHEME = "oren-app";

/** Where the page sends its actions, on its own origin. */
export const APP_CALL_PATH = "/.oren/call";

/** `machineId`: the other machine the app is on; null for this one. Both ids are UUIDs, so neither has a dot. */
export function appPageUrl(id: string, machineId: string | null = null): string {
    return `${APP_SCHEME}://${machineId === null ? id : `${id}.${machineId}`}/`;
}

/** Which app an address is, and on which machine: the other way round from `appPageUrl`. */
export function appOfHost(host: string): { readonly id: string; readonly machineId: string | null } {
    const [id = "", machineId = null] = host.split(".");
    return { id, machineId };
}

/** The icons an agent picks from; the renderer draws each (components/apps/AppIcon.tsx). */
export const APP_ICONS = [
    "activity", "alarm", "apple", "baby", "bed", "bell", "bike", "book", "bookmark", "brain", "briefcase", "cake", "calculator",
    "calendar", "camera", "car", "cat", "chart", "check", "clock", "code", "coffee", "coins", "compass", "cup", "dice", "dog",
    "droplet", "dumbbell", "film", "flag", "flame", "flower", "folder", "game", "gift", "globe", "graduation", "hammer", "heart",
    "home", "image", "key", "leaf", "lightbulb", "link", "list", "map", "message", "moon", "music", "note", "palette", "paw", "pen",
    "pill", "plane", "receipt", "rocket", "ruler", "scale", "shirt", "shopping", "smile", "snowflake", "sparkles", "star", "sun",
    "target", "ticket", "timer", "trophy", "umbrella", "user", "users", "utensils", "wallet", "wrench", "zap",
] as const;
export type AppIconName = (typeof APP_ICONS)[number];

export const APP_COLORS = ["orange", "red", "pink", "purple", "blue", "teal", "green", "lime", "yellow", "gray"] as const;
export type AppColor = (typeof APP_COLORS)[number];

export type AppPictures = Readonly<Record<"light" | "dark", string>>;

/** `failed`: its server didn't start; the app says why. */
export type AppState = "stopped" | "starting" | "running" | "failed";

export interface AppLogLine {
    readonly at: number;
    readonly level: "info" | "error";
    readonly text: string;
}

/** A version the app had before, to go back to. */
export interface AppVersion {
    readonly version: number;
    /** What it was called then. */
    readonly name: string;
    /** When it became the app. */
    readonly at: number;
    readonly pictures: AppPictures;
}

/** An action changed the app's data. */
export interface AppDataChange {
    readonly id: string;
    /** The page that did it, by the name it gave itself; null when it was an agent. */
    readonly page: string | null;
}

/** App → page: its data was changed by somebody else. */
export const APP_DATA_MESSAGE = "oren-app:data";
/** Page → app: it has drawn what it reads first. */
export const APP_DRAWN_MESSAGE = "oren-app:drawn";

/** In the address of an app's page: names one opening of it, through every reload and new version. */
export const APP_OPENING = "opening";

/** An app as the renderer sees it. */
export interface MiniApp {
    readonly id: string;
    readonly name: string;
    readonly about: string;
    readonly icon: AppIconName;
    readonly color: AppColor;
    /** Goes up with every change to its code. */
    readonly version: number;
    /** The thread that made it, while there is one. */
    readonly sessionId: string | null;
    /** The folder of the project it was made in. */
    readonly project: string | null;
    /** Pictures of it in each theme, taken when it was last saved: absolute paths. */
    readonly pictures: AppPictures;
    readonly state: AppState;
    /** Why it failed. */
    readonly error: string | null;
    readonly createdAt: number;
    readonly updatedAt: number;
}
