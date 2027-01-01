/**
 * React's `useEffectEvent`, which in React 19.2 goes on calling the first
 * function it was given when the component is wrapped in `memo` or
 * `forwardRef` (react/react#34831, fixed in 19.3). The message box is such a
 * component: files dropped on one thread went to the thread opened first.
 * Once oren is on React 19.3, React's own can take its place.
 */
import { useCallback, useInsertionEffect, useRef } from "react";

export function useEffectEvent<Args extends readonly unknown[], Result>(handler: (...args: Args) => Result): (...args: Args) => Result {
  const latest = useRef(handler);
  // Before any layout effect or event can call it.
  useInsertionEffect(() => {
    latest.current = handler;
  });
  return useCallback((...args: Args) => latest.current(...args), []);
}
