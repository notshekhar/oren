/** A reply's markdown as one plain line, for a place with room for a few words: code blocks go, marks go, words stay. */
export function plainLine(markdown: string, maxLength: number): string {
  const line = markdown
    // To its end, or to the end of the text: a cut reply may stop inside one.
    .replace(/^[ \t]*(```|~~~)[\s\S]*?(?:^[ \t]*\1[^\n]*$|$(?![\s\S]))/gm, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    // Rules, and the line under a table's head.
    .replace(/^[ \t|:*_-]+$/gm, " ")
    .replace(/^[ \t]*(?:#{1,6}|>|[-*+]|\d+[.)])[ \t]+/gm, "")
    .replace(/\*\*|__|~~|`|\|/g, "")
    .replace(/(^|[\s(])\*(\S[^*\n]*)\*/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
  return line.length > maxLength ? `${line.slice(0, maxLength).trimEnd()}…` : line;
}
