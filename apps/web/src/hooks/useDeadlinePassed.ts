import { useEffect, useState } from "react";

/** The longest a browser timer can wait. */
const TIMER_MAX_MS = 2_147_483_647;

/** Whether `deadline` (epoch ms) has passed, re-rendering the moment it does. */
export function useDeadlinePassed(deadline: number | null): boolean {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline === null || deadline <= now) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.min(Math.max(0, deadline - Date.now()) + 50, TIMER_MAX_MS));
    return () => clearTimeout(timer);
  }, [deadline, now]);
  return deadline !== null && deadline <= now;
}
