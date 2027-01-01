type Piece = string | number | false | null | undefined | readonly Piece[];

const flat = (piece: Piece): string => {
  if (piece === false || piece === null || piece === undefined) return "";
  return Array.isArray(piece) ? piece.map(flat).join("") : String(piece);
};

/** Joins markup. Every value is the page's own, so nothing is escaped. */
export const html = (strings: TemplateStringsArray, ...values: readonly Piece[]): string =>
  strings.reduce((out, text, index) => out + text + flat(values[index]), "");
