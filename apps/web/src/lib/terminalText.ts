/** Terminal output read as plain text, for places that are not a terminal. */

// oxlint-disable-next-line no-control-regex -- escape sequences are control characters
const ESCAPES = /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007\u001b]*(?:\u0007|\u001b\\)|[@-Z\\-_])/g;

/** What a line shows once a progress bar has redrawn it: the text after its last carriage return. */
function redrawn(line: string): string {
  return line.replace(/\r+$/, "").split("\r").at(-1) ?? "";
}

export function plainTerminalText(output: string): string {
  return output.replace(ESCAPES, "").split("\n").map(redrawn).join("\n").trimEnd();
}

/** The newest line with something on it. */
export function lastTerminalLine(output: string): string {
  return plainTerminalText(output).split("\n").at(-1)?.trim() ?? "";
}
