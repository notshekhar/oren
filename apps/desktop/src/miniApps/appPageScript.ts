/**
 * What oren adds to an app's page: `oren.call` and `oren.onChange`, a page
 * that follows its data when somebody else changes it, one that comes back
 * where the person was after it is loaded again, and the word that it has
 * drawn. Each part is a script for the page; together they share one scope,
 * with `tell` (pages/pageStyle.ts) before them.
 */
import { APP_CALL_PATH, APP_DATA_MESSAGE, APP_DRAWN_MESSAGE, APP_OPENING } from "@oren/genui/app";

/**
 * How a call shows it is from the app's own page: Chromium sends this type to
 * another address only where that allows it, and here none does. Electron
 * leaves the `Origin` header out, so there is no telling by that.
 */
export const CALL_TYPE = "application/json";

const CALL_SCRIPT = `
  // By this name the page knows its own changes when it hears of them.
  const page = Math.random().toString(36).slice(2);
  const changeListeners = new Set();
  let waiting = 0;
  window.oren = Object.freeze({
    call: async (action, input) => {
      waiting += 1;
      try {
        const response = await fetch(${JSON.stringify(APP_CALL_PATH)}, { method: "POST", headers: { "content-type": ${JSON.stringify(CALL_TYPE)} }, body: JSON.stringify({ action, input: input ?? {}, page }) });
        const { value, error } = await response.json();
        if (error !== undefined) throw new Error(error);
        return value;
      } finally {
        waiting -= 1;
        rememberPlace();
      }
    },
    onChange: (listener) => {
      changeListeners.add(listener);
      return () => changeListeners.delete(listener);
    },
  });`;

/** Several changes in a row are one piece of news. A page that doesn't listen is loaded again, once that disturbs nobody. */
const CHANGE_SCRIPT = `
  const isBusy = () => {
    const field = document.activeElement;
    const isTyping = document.hasFocus() && field && (field.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(field.tagName));
    return isTyping || [...document.querySelectorAll("video, audio")].some((media) => !media.paused);
  };
  const reloadWhenFree = () => (isBusy() ? setTimeout(reloadWhenFree, 1000) : location.reload());
  let news = 0;
  addEventListener("message", (event) => {
    if (event.source !== window.parent || !event.data || event.data.type !== ${JSON.stringify(APP_DATA_MESSAGE)} || event.data.page === page) return;
    clearTimeout(news);
    news = setTimeout(() => (changeListeners.size > 0 ? changeListeners.forEach((listener) => listener()) : reloadWhenFree()), 60);
  });`;

/**
 * Keeps how far everything is scrolled and what is typed but not sent, for the
 * next page of the same opening (APP_OPENING). It is put back as the page
 * draws what it belongs to, until the person does something themselves.
 */
const PLACE_SCRIPT = `
  const PLACE = "oren-place";
  const RESTORE_MS = 3000;
  const opening = new URLSearchParams(location.search).get(${JSON.stringify(APP_OPENING)});
  const readPlace = () => {
    try {
      const place = JSON.parse(sessionStorage.getItem(PLACE));
      return opening && place && place.opening === opening ? place : null;
    } catch {
      return null;
    }
  };
  const lastPlace = readPlace();
  const scrolled = new Map();
  const typed = new Set();
  const pathOf = (element) => {
    const steps = [];
    for (let at = element; at && at !== document.documentElement; at = at.parentElement) {
      if (at.id) return ["#" + CSS.escape(at.id), ...steps].join(" > ");
      steps.unshift(at.tagName.toLowerCase() + ":nth-child(" + (1 + [...at.parentElement.children].indexOf(at)) + ")");
    }
    return [":root", ...steps].join(" > ");
  };
  const keptOf = (elements, valueOf) => [...elements].filter((element) => element.isConnected).map((element) => [pathOf(element), valueOf(element)]);
  const isTick = (field) => field.type === "checkbox" || field.type === "radio";
  // From the first line on, or the empty page of the start would be remembered over it.
  let isRestoring = lastPlace !== null;
  let remembering = 0;
  const savePlace = () => {
    if (!opening || isRestoring) return;
    const place = { opening, scrolls: keptOf(scrolled.keys(), (box) => scrolled.get(box)), fields: keptOf(typed, (field) => (isTick(field) ? field.checked : field.value)) };
    try { sessionStorage.setItem(PLACE, JSON.stringify(place)); } catch {}
  };
  const rememberPlace = () => {
    clearTimeout(remembering);
    remembering = setTimeout(savePlace, 150);
  };
  addEventListener("scroll", ({ target }) => {
    const box = target === document ? document.scrollingElement : target;
    // Read now: by the time the page is taken away nothing is scrolled any more.
    scrolled.set(box, [box.scrollLeft, box.scrollTop]);
    rememberPlace();
  }, { capture: true, passive: true });
  addEventListener("input", ({ target }) => {
    if (!target.matches("input, textarea, select") || target.type === "password" || target.type === "file") return;
    typed.add(target);
    rememberPlace();
  }, true);
  addEventListener("click", rememberPlace, true);
  addEventListener("pagehide", savePlace);

  const putScroll = (box, [left, top]) => {
    if (box.scrollHeight - box.clientHeight < top - 1 || box.scrollWidth - box.clientWidth < left - 1) return false;
    box.scrollTo({ left, top, behavior: "instant" });
    return true;
  };
  const putField = (field, value) => {
    if (isTick(field)) field.checked = value;
    else field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  };
  const restorePlace = ({ scrolls, fields }) => {
    let missing = [...fields.map((entry) => [putField, ...entry]), ...scrolls.map((entry) => [putScroll, ...entry])];
    const put = () => {
      missing = missing.filter(([set, path, value]) => {
        const element = document.querySelector(path);
        return !element || !set(element, value);
      });
      if (missing.length === 0) stop();
    };
    const drawing = new MutationObserver(put);
    const stop = () => {
      isRestoring = false;
      drawing.disconnect();
      clearTimeout(deadline);
      for (const type of ["wheel", "pointerdown", "keydown"]) removeEventListener(type, stop, true);
    };
    const deadline = setTimeout(stop, RESTORE_MS);
    for (const type of ["wheel", "pointerdown", "keydown"]) addEventListener(type, stop, true);
    drawing.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    put();
  };
  addEventListener("DOMContentLoaded", () => lastPlace && restorePlace(lastPlace));`;

/** Drawn is when what it asked for first is there and on the screen. */
const DRAWN_SCRIPT = `
  const afterPaint = (next) => requestAnimationFrame(() => requestAnimationFrame(next));
  const tellDrawn = () => (waiting > 0 ? setTimeout(tellDrawn, 10) : afterPaint(() => (waiting > 0 ? tellDrawn() : tell({ type: ${JSON.stringify(APP_DRAWN_MESSAGE)} }))));
  addEventListener("DOMContentLoaded", () => setTimeout(tellDrawn));`;

/** Needs TELL_SCRIPT. */
export const APP_PAGE_SCRIPT = CALL_SCRIPT + CHANGE_SCRIPT + PLACE_SCRIPT + DRAWN_SCRIPT;
