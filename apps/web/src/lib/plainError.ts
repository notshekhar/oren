/** What an agent's raw error means to the person reading it. */

/** How agents and their services open every error, on top of each other. */
const PREFIX = /^(?:(?:Internal error|API Error|Error):\s*)+/i;
/** A status code where an error names one, and not any number in its text. */
const status = (codes: string) => `(?:\\(|HTTP |status |status code |API Error: )(?:${codes})\\b`;

/** First match wins: a refusal that says why it was made comes before the refusal. */
const MEANINGS: readonly (readonly [RegExp, string])[] = [
  [new RegExp(`rate_limit|rate limit|cooling down|too many requests|${status("429")}`, "i"), "This account hit its rate limit. Try again in a little while."],
  [new RegExp(`authentication_error|auth_unavailable|invalid x-api-key|^Authentication required$|${status("401")}`, "i"), "The agent isn't signed in. Sign in again in Settings → Agents."],
  [new RegExp(`overloaded|server is unavailable|${status("502|503|529")}`, "i"), "The agent's service is busy or down. Try again in a moment."],
  [/ECONNREFUSED|ECONNRESET|ENOTFOUND|ETIMEDOUT|fetch failed/, "Couldn't reach the agent's service. Check your internet connection."],
  [/the running prompt is being cancelled/i, "The last turn was still stopping. Send it again."],
];

/** One sentence for an error; one it doesn't know keeps its own words, less the prefixes. */
export function plainError(raw: string): string {
  const meaning = MEANINGS.find(([pattern]) => pattern.test(raw.replace(PREFIX, "").trim()) || pattern.test(raw));
  return meaning?.[1] ?? (raw.replace(PREFIX, "").trim() || raw);
}
