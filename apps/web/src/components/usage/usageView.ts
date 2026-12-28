/** What the Usage page was last set to show, kept between visits. */
import * as Schema from "effect/Schema";
import { useCallback, useMemo } from "react";

import { useLocalStorage } from "../../hooks/useLocalStorage";

const UsageView = Schema.Struct({
  tab: Schema.Literals(["cost", "tokens", "limits"]),
  period: Schema.Literals(["24h", "7d", "30d", "90d", "all"]),
  /** Agents left out of the figures. */
  hidden: Schema.Array(Schema.String),
});
type UsageView = typeof UsageView.Type;
export type UsageTab = UsageView["tab"];

const FIRST_VIEW: UsageView = { tab: "cost", period: "30d", hidden: [] };

export function useUsageView() {
  const [view, setView] = useLocalStorage("oren:usage-view", FIRST_VIEW, UsageView);
  const change = useCallback((next: Partial<UsageView>) => setView((current) => ({ ...current, ...next })), [setView]);
  const hidden = useMemo(() => new Set(view.hidden), [view.hidden]);
  return { tab: view.tab, period: view.period, hidden, change };
}
