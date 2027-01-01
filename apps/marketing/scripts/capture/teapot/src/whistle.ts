import type { Kettle } from "./kettle";

export function whistle(kettle: Kettle) {
  kettle.bell.ring();
}
