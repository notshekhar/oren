// Every window is drawn off screen, nothing is fetched from outside, no Dock icon.
const Module = require("node:module"); const load = Module._load; let patched;
const { spawn } = require("node:child_process"); const { join } = require("node:path");
if (process.env.CLOCK_SHIFT_MS) require("./clock.cjs").shiftClock(Number(process.env.CLOCK_SHIFT_MS));
const { fetch } = globalThis;
globalThis.fetch = (to, options) => (new URL(to.url ?? to).hostname === "127.0.0.1" ? fetch(to, options) : Promise.reject(new Error("offline")));
// The computer's real name stays out of the pictures, and its Tailscale out of this.
require("node:os").hostname = () => process.env.MACHINE_NAME;
require("node:child_process").spawn = (program, ...rest) =>
  /oren-tailnet/.test(program) ? spawn(process.env.BUN, [join(__dirname, "tailnet.ts"), ...rest[0]], rest[1]) : spawn(program, ...rest);
Module.syncBuiltinESMExports();
Module._load = function (request, ...rest) {
  const real = load.call(this, request, ...rest);
  if (request !== "electron" || !real.BrowserWindow) return real;
  if (patched) return patched;
  class Hidden extends real.BrowserWindow {
    constructor(o = {}) { super({ ...o, show: false, webPreferences: { ...o.webPreferences, offscreen: true } }); this.webContents.setFrameRate(60); }
    show() {} showInactive() {} focus() {} setFullScreen() {} 
  }
  real.app.dock?.hide();
  patched = new Proxy(real, { get: (t, k) => (k === "BrowserWindow" ? Hidden : t[k]) });
  return patched;
};
