/** What a part of the page you can use is: a state, how it looks, and what happens when you press something. */
export type Parts = Readonly<Partial<Record<"shot" | "side", string>>>;

export interface Running<State> {
  readonly state: State;
  set(change: Partial<State>): void;
  /** Runs `step` later, unless something newer stops it first. */
  after(milliseconds: number, step: () => void): void;
  /** Drops every step still waiting. */
  stop(): void;
}

export interface Demo<State> {
  readonly name: string;
  readonly initial: State;
  view(state: State): Parts;
  /** Once, when it comes into view. */
  begin?(running: Running<State>): void;
  /** A click on `data-do="action:value"`. */
  act?(running: Running<State>, action: string, value: string): void;
}
