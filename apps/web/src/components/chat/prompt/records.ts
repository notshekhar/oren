/** Reading what an agent sent, which can be anything. */
export type Rec = Record<string, unknown>;
export const rec = (value: unknown): Rec => (value && typeof value === "object" && !Array.isArray(value) ? (value as Rec) : {});
export const str = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value : undefined);
