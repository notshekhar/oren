/** Takes the pictures of one scene, in an app of its own. */
import { join } from "node:path";
import { App } from "./app";
import { RIG, SCENE } from "./places";
import { SCENES } from "./scenes";
import { seed } from "./seed";

const scene = SCENES[SCENE];
if (!scene) throw new Error(`No scene called ${SCENE}`);
await seed(scene.threads, scene.prepare);
const app = await App.start();
try {
  await app.until(`!!document.querySelector("[data-thread-row]")`, "the window");
  await scene.shoot(app);
} catch (problem) {
  const picture = join(RIG, "failed.png");
  await Bun.write(picture, await app.picture());
  console.error(`The window as it was then: ${picture}`);
  throw problem;
} finally {
  await app.stop();
}
