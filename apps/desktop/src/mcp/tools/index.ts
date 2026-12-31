/** Every tool oren's MCP server offers, and what it tells agents up front. */
import type { Apis } from "../../apis/index.js";
import type { SettingsCatalog } from "../../core/settingsCatalog.js";
import type { Subthreads } from "../../core/subthreads.js";
import type { ModelPick } from "../../core/threadModel.js";
import type { Databases } from "../../databases/index.js";
import type { DeviceService } from "../../devices/service.js";
import type { MiniApps } from "../../miniApps/index.js";
import type { Store } from "../../store/index.js";
import type { OrenTool } from "../protocol.js";
import { apiTools } from "./apis.js";
import { artifactTools, type ArtifactChanged } from "./artifacts.js";
import { databaseTools } from "./databases.js";
import { goalTools, type GoalReport } from "./goal.js";
import { deviceTools, type DeviceUsed } from "./devices.js";
import { miniAppTools } from "./miniApps.js";
import { pageTools, type PageToolDeps } from "./pages.js";
import { settingsTools } from "./settings.js";
import { threadTools } from "./threads.js";
import { uiTools } from "./ui.js";

/**
 * Agents show pages (pages.ts) instead of ```spec blocks, so `ui_guide` is
 * kept but not offered. To offer it again, turn this on and name the tool in
 * OREN_INSTRUCTIONS; the chat still draws the blocks.
 */
const OFFER_UI_GUIDE: boolean = false;

export interface OrenToolDeps {
  /** Pages shown in the thread; absent when oren runs without a window to check them in (tests). */
  readonly pages?: PageToolDeps;
  /** Absent when oren runs without a way to run them (tests). */
  readonly miniApps?: MiniApps;
  readonly store: Store;
  readonly subthreads: Subthreads;
  /** Whether a thread's turn is running, for lists that show it. */
  readonly running: (sessionId: string) => boolean;
  /** Archives a thread, or brings it back (core/threadArchive.ts). */
  readonly archive: (sessionId: string, archived: boolean) => void;
  /** Changes what a thread's next turn runs on (core/threadModel.ts). */
  readonly setModel: (sessionId: string, pick: ModelPick) => void;
  readonly settings: SettingsCatalog;
  readonly databases: Databases;
  readonly apis: Apis;
  /** The folder of a thread's project, which its API collections belong to; null for a thread without one. */
  readonly projectOf: (sessionId: string) => string | null;
  readonly artifactChanged: ArtifactChanged;
  /** The agent says the thread's goal is met, or blocked (core/goals.ts). */
  readonly reportGoal: GoalReport;
  /** Simulators, emulators and phones; absent when oren runs without them (tests). */
  readonly devices?: { readonly service: DeviceService; readonly used: DeviceUsed };
}

export function orenTools(deps: OrenToolDeps): OrenTool[] {
  return [
    ...(OFFER_UI_GUIDE ? uiTools() : []),
    ...(deps.pages ? pageTools(deps.pages) : []),
    ...artifactTools(deps.store, deps.artifactChanged),
    ...(deps.miniApps ? miniAppTools(deps.miniApps) : []),
    ...threadTools({ subthreads: deps.subthreads, store: deps.store, running: deps.running, archive: deps.archive, setModel: deps.setModel }),
    ...databaseTools(deps.databases),
    ...apiTools(deps.apis, deps.projectOf),
    ...settingsTools(deps.settings),
    ...goalTools(deps.reportGoal),
    ...(deps.devices ? deviceTools(deps.devices.service, deps.devices.used) : []),
  ];
}

