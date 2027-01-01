/** oren's icon in the menu bar, or near the clock on Windows and Linux: the way to the list, and to quit once the window is closed. */
import { Menu, nativeImage, type Rectangle, Tray } from "electron";

export interface NotchTrayDeps {
  readonly iconPath: () => string;
  /** The icon was clicked, and where it is. */
  readonly press: (icon: Rectangle) => void;
  /** macOS: the pointer came to the icon, most likely to click it. */
  readonly approach: () => void;
  readonly showList: () => void;
  readonly openOren: () => void;
  readonly quit: () => void;
}

const isMac = process.platform === "darwin";
const ICON_SIZE = 16;

/** macOS has its own file, in the right size, with a sharper one beside it. */
function iconFrom(path: string): Electron.NativeImage {
  const image = nativeImage.createFromPath(path);
  return isMac ? image : image.resize({ width: ICON_SIZE, height: ICON_SIZE });
}

export class NotchTray {
  readonly #deps: NotchTrayDeps;
  #tray: Tray | null = null;

  constructor(deps: NotchTrayDeps) {
    this.#deps = deps;
  }

  show(on: boolean): void {
    if (on === (this.#tray !== null)) return;
    if (on) return this.#open();
    this.#tray?.destroy();
    this.#tray = null;
  }

  /** What the pointer on it says, and how many questions wait, beside the icon where there is room for it. */
  says(text: string, waiting: number): void {
    this.#tray?.setToolTip(text);
    if (isMac) this.#tray?.setTitle(waiting > 0 ? String(waiting) : "", { fontType: "monospacedDigit" });
  }

  #open(): void {
    const { iconPath, press, approach, showList, openOren, quit } = this.#deps;
    const tray = new Tray(iconFrom(iconPath()));
    const menu = Menu.buildFromTemplate([
      ...(isMac ? [] : [{ label: "What the agents are doing", click: showList }]),
      { label: "Open oren", click: openOren },
      { type: "separator" },
      { label: "Quit oren", click: quit },
    ]);
    // A Mac opens a menu of its own on every click, and then says nothing of the click.
    if (isMac) tray.on("right-click", () => tray.popUpContextMenu(menu));
    else tray.setContextMenu(menu);
    // Linux desktops open the menu instead, and say nothing of a click.
    tray.on("mouse-enter", approach);
    tray.on("click", () => press(tray.getBounds()));
    this.#tray = tray;
  }
}
