/** Another computer: an oren with threads of its own. Says its pairing code once it is ready, and runs until its input ends. */
import { Album } from "./album";
import { App } from "./app";
import { chatOnly } from "./frames";
import { hideTheRestless } from "./pictures";
import { MACHINE_NAME } from "./places";
import { play } from "./play";
import { seed } from "./seed";
import { open, toTheEnd } from "./view";
import { FAR_THREADS } from "./world/far";

const threads = FAR_THREADS[MACHINE_NAME]!;
await seed(threads, ({ settings }) => settings.set("machines.tailscale", true));
const app = await App.start();
await app.until(`!!document.querySelector("[data-thread-row]")`, "the other computer's window");
await app.until(`window.loop.call("machines.status", {}).then(({ tailscale }) => tailscale.state === "running")`, "its network");
await app.call("machines.setSharing", { on: true });
await play(app, threads);
/** The long test should look long. */
const A_WHILE_MS = 15_000;

/** What is on its own screen, in the size the page has for it. */
async function takeItsScreen(): Promise<void> {
  const frames = [chatOnly(440, 420), chatOnly(350, 420, "-phone")];
  const album = new Album(app, "far");
  await app.look(frames[0]!.window, "light");
  await hideTheRestless(app);
  await open(app, "soak");
  await Bun.sleep(A_WHILE_MS);
  await album.takeEach("soak", frames, { ready: () => toTheEnd(app, "soak") });
  await album.finish();
}
if (threads.some(({ live }) => live)) await takeItsScreen();
const { code } = await app.call("machines.pairingCode", {});
console.log(code);
for await (const _ of console);
await app.stop();
