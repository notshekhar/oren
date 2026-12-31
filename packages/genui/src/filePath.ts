/**
 * File paths of any machine oren works on, in the URLs its schemes serve files
 * at. A Windows path (`C:\Users\x\a.png`) is written with forward slashes,
 * which Windows also reads, and gets a slash before the drive in a URL.
 *
 * Runtime-import-free: the renderer imports it.
 */

const WINDOWS_PATH = /^[A-Za-z]:[\\/]/;

/** Whichever system this code runs on: the path may be another machine's. */
export function isAbsolutePath(path: string): boolean {
    return WINDOWS_PATH.test(path) || (path.startsWith("/") && !path.startsWith("//"));
}

/** A Windows path with forward slashes. Elsewhere a backslash is part of a name, and stays. */
export function withForwardSlashes(path: string): string {
    return WINDOWS_PATH.test(path) ? path.replaceAll("\\", "/") : path;
}

export function pathToUrlPathname(path: string): string {
    const encoded = withForwardSlashes(path).split("/").map(encodeURIComponent).join("/");
    return encoded.startsWith("/") ? encoded : `/${encoded}`;
}

export function urlPathnameToPath(pathname: string): string {
    const path = decodeURIComponent(pathname);
    return WINDOWS_PATH.test(path.slice(1)) ? path.slice(1) : path;
}
