/**
 * What both ends of a page in the chat agree on: the desktop, which serves
 * the HTML an agent wrote on a scheme of its own, and the renderer, which
 * frames it. The page itself sits in between and speaks only `postMessage`.
 *
 * Runtime-import-free: the renderer imports it.
 */
import type { UiSubmission } from "./submission";

/** Pages are served on their own scheme, so they get their own policy instead of the app's. */
export const PAGE_SCHEME = "oren-page";
/** The URL's host for this machine's pages; another machine's is its id. */
export const PAGE_THIS_MACHINE = "local";

/** A page kept with its thread's files. One moved from another machine has a number before its name. A Windows path is written with forward slashes. */
export const PAGE_FILE = /^(?:[A-Za-z]:)?\/(?:[^/\n]+\/)*attachments\/[\w-]+\/(?:\d+-)?page-[\w-]+\.html$/;

export const PAGE_MIN_HEIGHT = 40;
/** A taller page scrolls inside its frame, so one that keeps growing cannot take the thread with it. */
export const PAGE_MAX_HEIGHT = 6000;

/** The page's colours: names an agent can rely on whatever oren's theme is. */
export const PAGE_COLORS = [
    "--background",
    "--foreground",
    "--card",
    "--card-foreground",
    "--popover",
    "--popover-foreground",
    "--secondary",
    "--secondary-foreground",
    "--muted",
    "--muted-foreground",
    "--border",
    "--input",
    "--ring",
    "--primary",
    "--primary-foreground",
    "--destructive",
    "--destructive-foreground",
    "--warning",
    "--warning-foreground",
    "--success",
    "--success-foreground",
    "--info",
    "--info-foreground",
] as const;

/** Every other variable a page is given. */
export const PAGE_FONTS = ["--font-sans", "--font-mono", "--radius"] as const;

export interface PageTheme {
    readonly appearance: "light" | "dark";
    /** Values by variable name; without any the page keeps its default palette for the appearance. */
    readonly variables: Readonly<Record<string, string>>;
}

/** The part of the page's address that carries the theme it starts with, so it never flashes another. */
export const PAGE_THEME_HASH = "#oren-theme=";

/** App → page: the theme changed. */
export const PAGE_THEME_MESSAGE = "oren-page:theme";
/** Page → app. */
export const PAGE_SIZE_MESSAGE = "oren-page:size";
export const PAGE_LINK_MESSAGE = "oren-page:link";
export const PAGE_ESCAPE_MESSAGE = "oren-page:escape";
export const PAGE_SUBMIT_MESSAGE = "oren-page:submit";

/** On a `<form>`: its fields are sent to the agent when the person submits it. */
export const PAGE_SUBMIT_ATTRIBUTE = "data-oren-submit";
/** Far more than a person fills in, and little enough to be a message. */
const SUBMISSION_MAX_CHARS = 20_000;

export type PageMessage =
    | { readonly type: typeof PAGE_SIZE_MESSAGE; readonly width: number; readonly height: number }
    | { readonly type: typeof PAGE_LINK_MESSAGE; readonly url: string }
    | { readonly type: typeof PAGE_ESCAPE_MESSAGE }
    | { readonly type: typeof PAGE_SUBMIT_MESSAGE; readonly submission: UiSubmission };

/** What a page said, checked: anything on it can post anything. */
export function readPageMessage(data: unknown): PageMessage | null {
    if (typeof data !== "object" || data === null) return null;
    const { type, width, height, url, json } = data as Record<string, unknown>;
    if (type === PAGE_ESCAPE_MESSAGE) return { type };
    if (type === PAGE_LINK_MESSAGE) return typeof url === "string" && /^https?:\/\//i.test(url) ? { type, url } : null;
    if (type === PAGE_SUBMIT_MESSAGE) {
        const submission = readSubmission(json);
        return submission && { type, submission };
    }
    if (type !== PAGE_SIZE_MESSAGE || !isLength(width) || !isLength(height)) return null;
    return { type, width, height };
}

/** Sent as JSON, so what the page put in it is plain data by the time the app reads it. */
function readSubmission(json: unknown): UiSubmission | null {
    if (typeof json !== "string" || json.length > SUBMISSION_MAX_CHARS) return null;
    try {
        const { result, state } = JSON.parse(json) as UiSubmission;
        return typeof state === "object" && state !== null ? { result, state } : null;
    } catch {
        return null;
    }
}

function isLength(value: unknown): value is number {
    return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function pageThemeHash(theme: PageTheme): string {
    return PAGE_THEME_HASH + encodeURIComponent(JSON.stringify(theme));
}

export function clampPageHeight(height: number): number {
    return Math.min(PAGE_MAX_HEIGHT, Math.max(PAGE_MIN_HEIGHT, Math.ceil(height)));
}
