import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_ICONS, appIconPicture } from "./appIcons";

const FOLDER = join(import.meta.dirname, "../../public/app-icons");

describe("the app's icons", () => {
  it("every one has its picture, and no picture is left over", () => {
    const wanted = new Set(APP_ICONS.flatMap(({ id }) => [appIconPicture(id, "dark"), appIconPicture(id, "light")]));
    expect(existsSync(FOLDER)).toBe(true);
    expect(readdirSync(FOLDER).toSorted()).toEqual([...wanted].map((picture) => `${picture}.png`).toSorted());
  });

  it("follow the theme when drawn for both, and fall back to oren's own when unknown", () => {
    expect(appIconPicture("orbit-glow", "light")).toBe("orbit-glow-light");
    expect(appIconPicture("pixel-o", "light")).toBe("pixel-o");
    expect(appIconPicture("gone", "dark")).toBe("default");
  });
});
