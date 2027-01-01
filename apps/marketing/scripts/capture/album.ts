/** The pictures of one section, and where in each the parts are that can be pressed on the page. */
import type { App, Box, Size } from "./app";
import type { Frame } from "./frames";
import { boxOf, pointAway } from "./hand";
import { save, saveFacts, THEMES } from "./pictures";
import { startWhole } from "./view";

/** What finds each part in the window, by the name the page has for it. */
export type Spots = Readonly<Record<string, string>>;

export interface Look {
  readonly spots?: Spots;
  /** For what no expression finds, such as buttons inside a page: where they are in the window. */
  readonly boxes?: Readonly<Record<string, Box>>;
  /** What has to be true of the window before each of the two pictures. */
  ready?(): Promise<void>;
}

/** The part of a box that is in the picture. */
function within(box: Box, clip: Box): Box {
  const x = Math.max(box.x - clip.x, 0);
  const y = Math.max(box.y - clip.y, 0);
  const round = (length: number) => Math.round(length * 10) / 10;
  return { x: round(x), y: round(y), width: round(Math.min(box.x + box.width - clip.x, clip.width) - x), height: round(Math.min(box.y + box.height - clip.y, clip.height) - y) };
}

export class Album {
  readonly #pictures: Record<string, { size: Size; isWindow: boolean; spots?: Record<string, Box> }> = {};
  constructor(
    private readonly app: App,
    private readonly section: string,
  ) {}

  async take(name: string, { suffix, window, clip, startsWhole }: Frame, { spots = {}, boxes = {}, ready }: Look = {}): Promise<void> {
    const picture = `${name}${suffix}`;
    for (const theme of THEMES) {
      await this.app.look(window, theme);
      await pointAway(this.app);
      await ready?.();
      await startWhole(this.app, startsWhole ? clip.y / (await this.app.zoom()) : 0);
      // The colours change over a moment.
      await Bun.sleep(350);
      await save(this.app, `${this.section}/${picture}-${theme}`, clip);
    }
    const found: Record<string, Box> = {};
    for (const [spot, box] of Object.entries(boxes)) found[spot] = within(box, clip);
    for (const [spot, expression] of Object.entries(spots)) found[spot] = within(await boxOf(this.app, expression), clip);
    const isWindow = clip.x === 0 && clip.y === 0;
    this.#pictures[picture] = { size: { width: clip.width, height: clip.height }, isWindow, ...(Object.keys(found).length > 0 && { spots: found }) };
  }

  /** The same moment in each of these shapes. */
  async takeEach(name: string, frames: readonly Frame[], look?: Look): Promise<void> {
    for (const frame of frames) await this.take(name, frame, look);
  }

  finish = (): Promise<void> => saveFacts(this.section, this.#pictures);
}
