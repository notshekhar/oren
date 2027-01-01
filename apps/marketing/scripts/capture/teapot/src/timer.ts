/** Counts a brew down, one second at a time. */
export class Timer {
  left: number;

  constructor(seconds: number) {
    this.left = seconds;
  }

  start(done: () => void) {
    const tick = setInterval(() => {
      this.left -= 1;
      if (this.left > 0) return;
      clearInterval(tick);
      done();
    }, 1000);
  }
}
