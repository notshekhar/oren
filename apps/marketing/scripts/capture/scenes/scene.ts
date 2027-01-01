/** What a section of the page needs pictures of: the threads there are, and what is done with them. */
import type { App } from "../app";
import type { Store } from "../seed";
import type { Thread } from "../world/steps";

export interface Scene {
  readonly threads: readonly Thread[];
  /** What else has to be there before the app starts. */
  prepare?(store: Store): Promise<void> | void;
  shoot(app: App): Promise<void>;
}
