/** The one shortcut that works in every app. */
import { globalShortcut } from "electron";

export class NotchShortcut {
  readonly #onPress: () => void;
  #held = "";
  #isTaken = false;

  constructor(onPress: () => void) {
    this.#onPress = onPress;
  }

  /** Another app has it, or it is not one. */
  get isTaken(): boolean {
    return this.#isTaken;
  }

  /** Empty for none. */
  hold(accelerator: string): void {
    if (accelerator === this.#held && !this.#isTaken) return;
    this.release();
    this.#held = accelerator;
    this.#isTaken = accelerator !== "" && !this.#register(accelerator);
  }

  release(): void {
    if (this.#held && !this.#isTaken) globalShortcut.unregister(this.#held);
    this.#held = "";
    this.#isTaken = false;
  }

  /** Electron throws for what it can't read as a shortcut. */
  #register(accelerator: string): boolean {
    try {
      return globalShortcut.register(accelerator, this.#onPress);
    } catch {
      return false;
    }
  }
}
