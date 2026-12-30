import { useEffect, useState } from "react";

/** `on`, and still true for `ms` after it turns off: what just ended stays readable for a moment. */
export function useLinger(on: boolean, ms: number): boolean {
  const [lingering, setLingering] = useState(on);
  useEffect(() => {
    if (on) {
      setLingering(true);
      return;
    }
    const timer = setTimeout(() => setLingering(false), ms);
    return () => clearTimeout(timer);
  }, [ms, on]);
  return on || lingering;
}
