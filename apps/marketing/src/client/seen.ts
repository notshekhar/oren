/** Calls `start` once, the first time `element` is properly in view. */
export function whenSeen(element: Element, start: () => void): void {
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      start();
    },
    // Not at its first pixel: a quarter of the window up.
    { rootMargin: "0px 0px -25% 0px" },
  );
  observer.observe(element);
}

export const prefersStill = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
