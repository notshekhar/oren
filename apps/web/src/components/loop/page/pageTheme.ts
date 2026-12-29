/** oren's look right now, as the variables a page is drawn with. */
import { PAGE_COLORS, PAGE_FONTS, type PageTheme } from "@oren/genui/page";
import { useSyncExternalStore } from "react";

const VARIABLES = [...PAGE_COLORS, ...PAGE_FONTS];

function readPageTheme(): PageTheme {
  const root = document.documentElement;
  const style = getComputedStyle(root);
  const variables = Object.fromEntries(
    VARIABLES.map((name) => [name, style.getPropertyValue(name).trim()]).filter(([, value]) => value !== ""),
  );
  return { appearance: root.classList.contains("dark") ? "dark" : "light", variables };
}

let current: PageTheme | undefined;
let currentJson = "";

/** One object for as long as nothing changed, which useSyncExternalStore needs. */
function pageTheme(): PageTheme {
  const next = readPageTheme();
  const json = JSON.stringify(next);
  if (!current || json !== currentJson) {
    current = next;
    currentJson = json;
  }
  return current;
}

/** A theme, a palette or a font is always a change of `<html>`'s class or attributes. */
function onThemeChange(changed: () => void): () => void {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
  return () => observer.disconnect();
}

export function usePageTheme(): PageTheme {
  return useSyncExternalStore(onThemeChange, pageTheme);
}
