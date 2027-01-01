/** Moves the clock of the process, or the page, it runs in. Sent to the page as text, so it can use nothing from outside. */
function shiftClock(milliseconds) {
  const RealDate = Date;
  globalThis.Date = class extends RealDate {
    constructor(...parts) {
      if (parts.length > 0) super(...parts);
      else super(RealDate.now() + milliseconds);
    }
    static now() {
      return RealDate.now() + milliseconds;
    }
  };
}

/** From now to today's twenty to four. */
function shiftToAfternoon() {
  const now = new Date();
  return new Date(now).setHours(15, 40, 0, 0) - now.getTime();
}

module.exports = { shiftClock, shiftToAfternoon };
