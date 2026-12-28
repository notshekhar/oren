/**
 * Opens the system's file dialog (Finder on macOS) and resolves with what
 * was picked; empty when it was cancelled. A file input, so each pick is a
 * `File` with its path, exactly like a dropped one (composerDrops.ts).
 */
export function pickFiles(): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.addEventListener("change", () => resolve(Array.from(input.files ?? [])), { once: true });
    input.addEventListener("cancel", () => resolve([]), { once: true });
    input.click();
  });
}
