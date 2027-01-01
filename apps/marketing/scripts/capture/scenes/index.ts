/** What there is to take: one for each part of the page that shows the app, and the film. */
import { cups } from "./cups";
import { film, filmWide } from "./film";
import { filmApp } from "./filmApp";
import { hero } from "./hero";
import { limit } from "./limit";
import { list } from "./list";
import { machines } from "./machines";
import { page } from "./page";
import { reading } from "./reading";
import type { Scene } from "./scene";
import { splitting } from "./splitting";
import { tools } from "./tools";

/** Every picture on the page. */
export const PAGE_SCENES: Readonly<Record<string, Scene>> = { hero, limit, reading, splitting, list, page, cups, machines, tools };
/** The films are for videos, so they are only taken when they are asked for. */
export const SCENES: Readonly<Record<string, Scene>> = { ...PAGE_SCENES, film, "film-wide": filmWide, "film-app": filmApp };
