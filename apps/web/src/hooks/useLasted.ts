import { useEffect, useState } from "react";

/** True once `on` has been true for `ms` without a break. */
export function useLasted(on: boolean, ms: number): boolean {
  const [lasted, setLasted] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setLasted(true), ms);
    return () => {
      clearTimeout(timer);
      setLasted(false);
    };
  }, [ms, on]);
  return on && lasted;
}
