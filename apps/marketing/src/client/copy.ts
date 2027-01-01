/** Copy buttons: `data-copy` holds the text, the button says how it went. */
const SAID_MS = 1800;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function selectText(element: Element | null): void {
  if (element) window.getSelection()?.selectAllChildren(element);
}

async function onCopy(button: HTMLButtonElement): Promise<void> {
  const label = button.querySelector("[data-label]");
  const isCopied = await copyText(button.dataset.copy ?? "");
  // Without the clipboard's permission, the text is at least ready for ⌘C.
  if (!isCopied) selectText(button.parentElement?.querySelector("code") ?? null);
  if (!label) return;
  label.textContent = isCopied ? "Copied" : "Selected";
  button.toggleAttribute("data-copied", isCopied);
  window.setTimeout(() => {
    label.textContent = "Copy";
    button.removeAttribute("data-copied");
  }, SAID_MS);
}

export function wireCopyButtons(): void {
  document.querySelectorAll<HTMLButtonElement>("button[data-copy]").forEach((button) => button.addEventListener("click", () => void onCopy(button)));
}
