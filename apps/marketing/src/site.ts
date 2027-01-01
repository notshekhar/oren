/** Addresses and facts the whole page shares. */
export const REPO_URL = "https://github.com/notshekhar/oren";
export const RELEASES_URL = `${REPO_URL}/releases/latest`;
export const INSTALL_COMMAND = "curl -fsSL https://raw.githubusercontent.com/notshekhar/oren/main/install.sh | bash";
export const WINDOWS_INSTALL_COMMAND = "irm https://raw.githubusercontent.com/notshekhar/oren/main/install.ps1 | iex";
/** What the installer does for you on a Mac, for those who download the app themselves. */
export const UNQUARANTINE_COMMAND = "xattr -dr com.apple.quarantine /Applications/oren.app";

export const TITLE = "oren: all your coding agents in one calm window";
export const DESCRIPTION =
  "A desktop app for Claude Code, Codex, OpenCode, Antigravity, Grok Build, loop and any other ACP agent, on the plans you already have. For macOS, Windows and Linux.";

export type BuildId = "darwin-arm64" | "darwin-x64" | "win32-x64" | "linux-x64" | "linux-arm64";

export interface Build {
  readonly id: BuildId;
  readonly name: string;
  readonly file: string;
}

export const BUILDS: readonly Build[] = [
  { id: "darwin-arm64", name: "Mac, Apple silicon", file: "oren-darwin-arm64.zip" },
  { id: "darwin-x64", name: "Mac, Intel", file: "oren-darwin-x64.zip" },
  { id: "win32-x64", name: "Windows 10 and 11, 64-bit", file: "oren-win32-x64.exe" },
  { id: "linux-x64", name: "Linux, x64", file: "oren-linux-x64.tar.gz" },
  { id: "linux-arm64", name: "Linux, arm64", file: "oren-linux-arm64.tar.gz" },
];

export const downloadUrl = (build: Build): string => `${RELEASES_URL}/download/${build.file}`;
