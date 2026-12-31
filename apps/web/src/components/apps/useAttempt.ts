import { useState } from "react";

/** Something a dialog does that takes a moment and can fail, which it then says. */
export function useAttempt() {
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const attempt = (task: () => Promise<unknown>, onDone: () => void) => {
    setIsBusy(true);
    setProblem(null);
    task().then(onDone, (cause: unknown) => {
      setProblem(cause instanceof Error ? cause.message : String(cause));
      setIsBusy(false);
    });
  };
  return { isBusy, problem, attempt };
}
