import { useEffect, useState } from "react";

/** `value`, and for `ms` after it turns null the last one it was: what just went stays readable for a moment. */
export function useLingering<T extends string | true>(value: T | null, ms: number): T | null {
  const [last, setLast] = useState(value);
  useEffect(() => {
    if (value !== null) {
      setLast(value);
      return;
    }
    const timer = setTimeout(() => setLast(null), ms);
    return () => clearTimeout(timer);
  }, [ms, value]);
  return value ?? last;
}

/** `on`, and still true for `ms` after it turns off. */
export function useLinger(on: boolean, ms: number): boolean {
  return useLingering(on ? true : null, ms) !== null;
}
