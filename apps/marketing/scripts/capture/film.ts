/** Films the window: a picture whenever it has changed, with the moment it did, and the moments that were named. */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { $ } from "bun";
import type { App, Box } from "./app";
import { refusePersonalData } from "./pictures";
import { RIG } from "./places";

/** Of 100. */
const QUALITY = 90;

interface Shot {
  readonly at: number;
  readonly png: Buffer;
}
interface Mark {
  readonly at: number;
  /** Where the hand pressed, on the picture. */
  readonly press?: Box;
}

export class Film {
  readonly #shots: Shot[] = [];
  readonly #marks: Record<string, Mark> = {};
  readonly #began = performance.now();
  #rolling: Promise<void> | undefined;
  #isOver = false;

  constructor(
    private readonly app: App,
    private readonly clip: Box,
    /** Done to the window before each picture. */
    private readonly tidy: () => Promise<void>,
  ) {}

  readonly #now = (): number => Math.round(performance.now() - this.#began);

  roll(): void {
    this.#rolling = this.#shoot();
  }

  async #shoot(): Promise<void> {
    while (!this.#isOver) {
      await this.tidy();
      const at = this.#now();
      const png = await this.app.picture(this.clip);
      if (!this.#shots.at(-1)?.png.equals(png)) this.#shots.push({ at, png });
    }
  }

  async mark(name: string, press?: Box): Promise<void> {
    await refusePersonalData(this.app, name);
    const { x, y } = this.clip;
    this.#marks[name] = { at: this.#now(), ...(press && { press: { ...press, x: press.x - x, y: press.y - y } }) };
  }

  /** Writes the pictures and what is known about them into the scene's own folder. */
  async cut(): Promise<string> {
    this.#isOver = true;
    await this.#rolling;
    const folder = join(RIG, "film");
    await mkdir(folder, { recursive: true });
    await Promise.all(this.#shots.map(({ png }, i) => Bun.write(join(folder, `${name(i)}.png`), png)));
    await $`ls ${folder} | sed 's/.png$//' | xargs -P 8 -I{} cwebp -quiet -preset text -q ${QUALITY} -sharp_yuv ${folder}/{}.png -o ${folder}/{}.webp`;
    await $`find ${folder} -name "*.png" -delete`;
    const { width, height } = this.clip;
    await Bun.write(join(folder, "film.json"), `${JSON.stringify({ width, height, shots: this.#shots.map(({ at }) => at), marks: this.#marks }, null, 1)}\n`);
    return folder;
  }
}

const name = (i: number): string => String(i).padStart(3, "0");
