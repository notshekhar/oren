import type { Bell } from "./bell";

export interface Kettle {
  readonly bell: Bell;
  degrees: number;
  litres: number;
}

export const isBoiling = (kettle: Kettle) => kettle.degrees >= 100;
