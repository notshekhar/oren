/**
 * oren's desktop shell.
 *
 * Opens the window, runs oren core in this process (loop's RPC, answered by
 * ACP agents and oren's own SQLite store), keeps the workspace host alive, and
 * pipes between them. This file only wires the parts together; each lives in
 * `core/`, `window/` or `ipc/`.
 */
import { app, ipcMain, MessageChannelMain, nativeImage, powerMonitor, powerSaveBlocker, shell, utilityProcess } from "electron";
import { homedir, hostname } from "node:os";
import { join, resolve } from "node:path";

import { openDesktop } from "pet-engine/desktop/desktop";
import { openEars } from "pet-engine/desktop/ears";
import { PetSettingsStore } from "pet-engine/desktop/settings";

import { AgentConnection, type AgentEvents } from "./acp/connection.js";
import { accountEnvironment, findAccount, prepareAccount } from "./agents/accounts.js";
import { readAntigravityQuota } from "./agents/antigravityQuota.js";
import { agentEnvironment } from "./agents/environment.js";
import { AcpRegistry } from "./agents/acpRegistry.js";
import { adapterLaunch } from "./agents/launch.js";
import { detectLocalAgents } from "./agents/localAgents.js";
import { NativePrograms } from "./agents/nativePrograms.js";
import { agentSpec, ANTIGRAVITY, kindOf } from "./agents/registry.js";
import { openInTerminal, writeTerminalScript } from "./agents/terminal.js";
import { launchEnvFor } from "./core/agentSettings.js";
import { OrenCore } from "./core/index.js";
import { ModelPrices } from "./core/modelPrices.js";
import { createDeviceService } from "./devices/index.js";
import { HostClient, type HostProcess } from "./hostClient.js";
import { TERMINAL_PORT_CHANNEL } from "./hostProtocol.js";
import { PreviewManager, PreviewSessions } from "./preview.js";
import { connectCore, handleCalls } from "./ipc/coreBridge.js";
import { connectMachines } from "./ipc/machinesBridge.js";
import { resolveInstallLayout } from "./updateInstall.js";
import { AppIcon } from "./window/appIcon.js";
import { BundleIcon } from "./window/bundleIcon.js";
import { backgroundAlerts } from "./window/backgroundAlerts.js";
import type { DoneRow } from "./window/promptNotifier.js";
import { systemNotifier } from "./window/systemNotification.js";
import { connectHost } from "./ipc/hostBridge.js";
import { connectPreviews } from "./ipc/previews.js";
import { connectUpdates } from "./ipc/updates.js";
import { Machines } from "./machines/index.js";
import { TailnetProcess } from "./machines/tailnet.js";
import { tailnetName } from "./machines/tailnetName.js";
import { createOrenMcpHost } from "./mcp/launch.js";
import { removeDeadSockets } from "./mcp/sockets.js";
import { clipboardFilePaths } from "./ipc/clipboardFiles.js";
import { fetchDroppedImage } from "./ipc/droppedImage.js";
import { KeepAwake, type SessionStatus } from "./keepAwake.js";
import { Skills } from "./skills/index.js";
import { connectOnboarding } from "./onboarding/bridge.js";
import { isFirstLaunch } from "./onboarding/firstLaunch.js";
import { OnboardingWindow } from "./onboarding/window.js";
import { commitFiles } from "./notch/commit.js";
import { OrenNotch } from "./notch/index.js";
import { NotchRest } from "./notch/rest.js";
import { NotchSettingsStore } from "./notch/settings.js";
import { OrenPet } from "./pet/index.js";
import { petAppSettings } from "./pet/settings.js";
import { openStore } from "./store/index.js";
import { DEV_BUILD_FLAG } from "./window/devBuild.js";
import { keepPreviewLinksInPanel, MainWindow } from "./window/mainWindow.js";
import { handleAppScheme } from "./window/appProtocol.js";
import { handleImageScheme } from "./window/imageProtocol.js";
import { previewApp, previewPage } from "./window/pagePreview.js";
import { handlePageScheme } from "./window/pageProtocol.js";
import { watchPressesElsewhere } from "./window/pressesElsewhere.js";
import { handleRendererScheme, registerRendererScheme, RENDERER_ORIGIN } from "./window/rendererProtocol.js";

registerRendererScheme();
// Windows shows notifications only for a program it knows by the id on its shortcut (installer.iss).
app.setAppUserModelId("dev.notshekhar.oren");

/**
 * Paths are resolved from Electron's app root, not from this file.
 *
 * MEASURED: neither of the usual handles survives bundling here. Bun rewrites
 * `__dirname` in its CommonJS output to the **source** directory (`src/`), and
 * `import.meta.url` to the package root — so a path built from either was one
 * level off, and the preload plus every renderer asset 404'd with an error that
 * pointed at a plausible-looking wrong directory.
 *
 * `app.getAppPath()` is the directory holding this package's package.json in
 * development and the asar root once packaged, which is exactly what `dist/`
 * hangs off in both cases.
 */
const distDirectory = join(app.getAppPath(), "dist");
/** Laid down by build.ts. */
const rendererDirectory = resolve(distDirectory, "renderer");
const preloadPath = resolve(distDirectory, "preload", "index.cjs");
/** The workspace host's entry, forked as a utility process. Same trap as above. */
const hostPath = resolve(distDirectory, "host", "index.cjs");
/** macOS notifications (native/notify.mm), compiled into dist by `build.ts`. */
const notifyAddonPath = resolve(distDirectory, "native", "notify.node");
/** Presses outside oren (native/presses.mm), likewise. */
const pressesAddonPath = resolve(distDirectory, "native", "presses.node");
/** What the pet sees of the desktop (pet-engine's native/desktop.mm), likewise. */
const desktopAddonPath = resolve(distDirectory, "native", "desktop.node");
/** A Mac's notch (native/notch.mm), likewise. */
const notchAddonPath = resolve(distDirectory, "native", "notch.node");
const earsAddonPath = resolve(distDirectory, "native", "ears.node");
/** The window icon, copied into dist alongside the renderer by `build.ts`. */
const appIconPath = resolve(distDirectory, "icon.png");

/**
 * oren's own folder: its database and the agents added from the ACP registry
 * live here. `OREN_HOME` moves it (tests, dev runs).
 */
const orenHome = process.env["OREN_HOME"] ?? join(homedir(), ".oren");
const agentsRoot = join(orenHome, "agents");

const store = openStore(join(orenHome, "oren.db"));
const skills = new Skills({ orenHome, settings: store.settings });
/** Each account's home folder (agents/accountHome.ts). */
const accountsRoot = join(orenHome, "accounts");
/** Claude's and Codex's programs, fetched on their first start rather than shipped (agents/nativePrograms.ts). */
const programs = new NativePrograms({
  root: agentsRoot,
  settings: store.settings,
  personEnv: agentEnvironment,
  log: (line) => console.error(`[oren agents] ${line}`),
});
const agentEnv = (agentId?: string) => {
  const base = agentEnvironment();
  if (!agentId) return base;
  const kind = kindOf(store.settings, agentId);
  const env = { ...base, ...programs.env(agentId), ...launchEnvFor(kind, store.settings, skills.setup(kind)) };
  const account = findAccount(store.settings, agentId);
  return account ? accountEnvironment(account, accountsRoot, env) : env;
};
/** Starts an agent's adapter; an account's folder is laid out first. */
const connectAgent = async (agentId: string, events: AgentEvents) => {
  const account = findAccount(store.settings, agentId);
  if (account) await prepareAccount(account, accountsRoot, agentEnvironment());
  await programs.ready(agentId);
  return AgentConnection.open(adapterLaunch(agentSpec(store.settings, agentId), agentEnv(agentId)), events);
};
detectLocalAgents(agentEnv()["PATH"]);
/** Simulators, emulators and phones for the Device panel and the agents' device tools. */
const devices = createDeviceService({
  env: () => agentEnvironment(),
  simInputPath: resolve(distDirectory, "native", "oren-siminput"),
});
const petSettings = new PetSettingsStore(store.settings, { isDevBuild: !app.isPackaged });
const notchSettings = new NotchSettingsStore(store.settings);
const core = new OrenCore({
  store,
  appSettings: [...petAppSettings(petSettings), ...notchSettings.appSettings],
  skills,
  devices,
  homeCwd: homedir(),
  worktreesRoot: join(orenHome, "worktrees"),
  attachmentsRoot: join(orenHome, "attachments"),
  sqliteWorker: resolve(distDirectory, "sqlite", "worker.cjs"),
  apiScriptWorker: resolve(distDirectory, "apis", "scriptWorker.cjs"),
  trash: (path) => shell.trashItem(path),
  connect: connectAgent,
  previewPage,
  miniApps: {
    root: join(orenHome, "apps"),
    runtime: { worker: resolve(distDirectory, "miniApps", "appWorker.cjs"), execPath: process.execPath },
    preview: previewApp,
  },
  modelPrices: new ModelPrices(join(orenHome, "model-prices.json")),
  readQuota: (agentId) =>
    kindOf(store.settings, agentId) === ANTIGRAVITY
      ? readAntigravityQuota(adapterLaunch(agentSpec(store.settings, agentId), agentEnv(agentId)))
      : undefined,
  agents: {
    registry: new AcpRegistry(join(agentsRoot, "registry.json")),
    root: agentsRoot,
    accountsRoot,
    env: agentEnv,
    programs,
    openTerminal: (launch, title) => openInTerminal(launch, title, agentsRoot),
    writeTerminalScript: (launch, title) => writeTerminalScript(launch, title, agentsRoot),
  },
  // Only called when a turn opens a session, long after `mcpHost` exists.
  orenServerFor: (sessionId) => mcpHost.serverFor(sessionId),
});
/** oren's own MCP server, which every thread's agent gets (mcp/). */
const mcpHost = createOrenMcpHost({
  orenHome,
  distDirectory,
  version: app.getVersion(),
  tools: () => core.mcpTools,
  log: (line) => console.error(`[oren mcp] ${line}`),
});

/**
 * git, terminals and the filesystem, in a process of their own.
 *
 * `uv_spawn` blocks the thread that calls it, and all three spawn constantly —
 * a workspace diff forks per repository, a shell pumps a build log — so on
 * this thread they would stall oren core and every agent turn it is streaming.
 */
const host = new HostClient(
  () =>
    utilityProcess.fork(hostPath, [], {
      // Named so it is identifiable in Activity Monitor rather than being a
      // second anonymous "Electron Helper" nobody can account for.
      serviceName: "oren workspace host",
      stdio: "pipe",
    }) as unknown as HostProcess,
);
/** This computer's name as people know it: macOS adds `.local`. */
const computerName = hostname().replace(/\.local$/, "");
/** Threads on the user's other machines, and theirs on this one. */
const machines = new Machines({
  store,
  core,
  host,
  tailnet: new TailnetProcess({
    program: resolve(distDirectory, "native", process.platform === "win32" ? "oren-tailnet.exe" : "oren-tailnet"),
    dir: join(orenHome, "tailnet"),
    hostname: tailnetName(store.settings, computerName),
    log: (line) => console.error(`[oren tailnet] ${line}`),
  }),
  copiesRoot: join(orenHome, "machines"),
  receivedRoot: join(orenHome, "received"),
  name: computerName,
  version: app.getVersion(),
  log: (line) => console.error(`[oren machines] ${line}`),
});
const previews = new PreviewManager(new PreviewSessions(machines.source));
/** The installed oren.app's icon; a build run from its folder has only Electron's own app. */
const bundleIcon =
  process.platform === "darwin" && app.isPackaged
    ? new BundleIcon({ bundle: resolveInstallLayout(process.execPath, "darwin").root, settings: store.settings })
    : null;
/** On a Mac the Dock's and the app's, elsewhere the window's. */
const appIcon = new AppIcon({
  folder: join(rendererDirectory, "app-icons"),
  settings: store.settings,
  show: (path) => {
    // An empty image gives the Dock the bundle's icon back.
    if (process.platform === "darwin") app.dock?.setIcon(path ?? nativeImage.createEmpty());
    else mainWindow.current?.setIcon(path ?? appIconPath);
    bundleIcon?.wear(path).catch((cause: unknown) => console.error("[oren] the app could not keep its icon", cause));
  },
});
const mainWindow = new MainWindow({ preloadPath, iconPath: () => appIcon.path ?? appIconPath, onLoad: connectTerminalPort });
/** oren's story, told over the desktop on the first launch (onboarding/). */
const onboarding = new OnboardingWindow(preloadPath);
const openThread = (id: string, onChanges = false) => {
  mainWindow.reveal();
  mainWindow.forwardWhenLoaded("loop:open-session", { sessionId: id, onChanges });
};
const sessionRow = async (sessionId: string) => (await machines.call("session.get", { sessionId })) as DoneRow | null;
/** The animal on the desktop (pet/). */
const pet = new OrenPet({
  settings: petSettings,
  desktop: openDesktop(desktopAddonPath),
  ears: openEars(earsAddonPath),
  page: { url: `${RENDERER_ORIGIN}/pet.html`, preloadPath, preloadArguments: app.isPackaged ? [] : [DEV_BUILD_FLAG] },
  mainWindow,
  // Elsewhere than on macOS oren ends with its window, and the pet with it.
  mayBeSeen: () => !onboarding.current && (process.platform === "darwin" || mainWindow.current !== null),
  sessionRow,
  openThread,
});
/** What the agents are doing, at the top of the screen (notch/). */
const notch = new OrenNotch({
  settings: notchSettings,
  page: { url: `${RENDERER_ORIGIN}/notch.html`, preloadPath },
  addonPath: notchAddonPath,
  iconPath: () => appIcon.path ?? appIconPath,
  menuBarIconPath: resolve(distDirectory, "menuBarTemplate.png"),
  call: (method, params) => machines.call(method, params),
  machineName: (id) => store.machines.list().find((machine) => machine.id === id)?.name,
  isOrenInFront: () => mainWindow.isFocused(),
  mayBeSeen: () => !onboarding.current,
  openThread,
  openOren: () => mainWindow.reveal(),
  commit: (sessionId, files, message) => commitFiles({ thread: sessionRow, host }, sessionId, files, message),
  rest: new NotchRest({ sessions: store.sessions, host }),
  tellWindow: (channel, payload) => mainWindow.forward(channel, payload),
  quit: () => app.quit(),
});
const forward = (channel: string, payload: unknown) => {
  mainWindow.forward(channel, payload);
  onboarding.forward(channel, payload);
};

/**
 * Give the host a pipe straight to the renderer, for terminal output.
 *
 * Every PTY byte would otherwise arrive here purely to be handed on — read,
 * re-serialised and forwarded, adding nothing. A transferred MessagePort
 * removes that hop: the host writes and the renderer reads.
 *
 * Called whenever either end is replaced, because a port is only valid for the
 * pair that holds it. A renderer reload kills the far end; a host restart kills
 * the near one. Both re-run this, and the host closes the port it was holding
 * before taking the new one, so reloading in a loop cannot leak ports.
 */
function connectTerminalPort(): void {
  const target = mainWindow.current;
  if (!target || !host.running) return;
  const { port1, port2 } = new MessageChannelMain();
  host.transferPort(port1);
  target.webContents.postMessage(TERMINAL_PORT_CHANNEL, null, [port2]);
}

/**
 * One oren per profile.
 *
 * Launching the app again — from the Dock, Spotlight, or an agent running
 * `open -a oren` — would otherwise start a second copy: two dock icons, and
 * underneath them two cores writing the same `oren.db`.
 *
 * Electron keys this lock on the user-data directory, so a deliberate second
 * profile (`--user-data-dir`, which is how the app is driven under test) is
 * still free to run alongside. Only accidental duplicates of the same install
 * are refused.
 *
 * Everything at module scope so far is inert — the core opens its database
 * but starts no agent until a turn needs one — so quitting here starts
 * nothing that needs unwinding.
 */
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) app.quit();

app.whenReady().then(() => {
  // `quit()` above is not immediate; without this the loser of the race would
  // still spin up a core and a window before the process went away.
  if (!gotSingleInstanceLock) return;
  handleRendererScheme(rendererDirectory);
  handleImageScheme(machines.source);
  handlePageScheme(machines.source);
  handleAppScheme(machines.source);
  app.on("web-contents-created", (_event, contents) => keepPreviewLinksInPanel(contents));

  const showNotification = systemNotifier(notifyAddonPath);
  const alerts = backgroundAlerts({
    // One of the two says it, never both.
    notify: (request) => (notch.speaks ? null : showNotification(request)),
    isFocused: () => mainWindow.isFocused(),
    window: () => mainWindow.current,
    open: openThread,
    sessionRow,
  });
  const keepAwake = new KeepAwake(powerSaveBlocker);
  connectCore(core, forward, (message) => {
    alerts(message);
    pet.tap(message);
    notch.tap(message);
    if (message.method === "session.status") keepAwake.status(message.params as SessionStatus);
  });
  machines.on("stayAwake", (on) => keepAwake.inUse(on));
  handleCalls(machines);
  connectMachines(machines, forward, (message) => {
    // A thread started and only ever used over there tells its own person when it is done.
    const { sessionId } = message.params as { sessionId?: string };
    if (message.method === "session.status" && !(sessionId && machines.follows(sessionId))) return;
    alerts(message);
    pet.tap(message);
    notch.tap(message);
  });
  machines.start();
  // Left by earlier runs. Here, where only one oren of this profile gets to, and before any agent starts.
  programs.removeUnused();
  removeDeadSockets(orenHome);
  void core.miniApps?.removeLeftDrafts();
  void mcpHost.start().catch((error: unknown) => console.error(`[oren mcp] could not start: ${String(error)}`));
  void core.startAutomation().catch((error: unknown) => console.error(`[oren automation] could not start: ${String(error)}`));
  connectHost(host, forward, connectTerminalPort);
  connectUpdates(forward, () => core.markTurnsForResume());
  // A reboot or log-out cuts turns off the way an update does: they go on next launch.
  powerMonitor.on("shutdown", () => core.markTurnsForResume());
  // A machine that comes back while nobody is here can wait for the next retry; now somebody is.
  powerMonitor.on("resume", () => machines.wake());
  app.on("browser-window-focus", () => machines.wake());
  core.resumeInterruptedTurns();
  connectPreviews(previews, forward);

  // Asked once on mount, because a reload mid-fullscreen would otherwise wait
  // for a transition that already happened.
  ipcMain.handle("loop:window.isFullscreen", () => mainWindow.isFullScreen());
  ipcMain.handle("loop:window.isFocused", () => mainWindow.isFocused());
  ipcMain.handle("loop:window.setAppIcon", (_event, picture: string | null) => appIcon.set(picture));
  // Files copied in Finder / Explorer, so a paste can put their paths in.
  ipcMain.handle("loop:clipboard.filePaths", () => clipboardFilePaths());
  ipcMain.handle("loop:drop.fetchImage", (_event, url: string) => fetchDroppedImage(url));

  watchPressesElsewhere(pressesAddonPath, () => mainWindow.forward("loop:window.pressElsewhere", null));

  connectOnboarding({ onboarding, mainWindow, store });

  appIcon.start();
  const openFirstWindow = () => (isFirstLaunch(store) ? onboarding.open("first") : mainWindow.open());
  openFirstWindow();
  pet.start();
  notch.start();
  app.on("browser-window-focus", () => notch.lookAgain());
  app.on("browser-window-blur", () => notch.lookAgain());

  app.on("activate", () => {
    if (!mainWindow.current && !onboarding.current) openFirstWindow();
  });
  app.on("second-instance", () => (onboarding.current ? onboarding.reveal() : mainWindow.reveal()));
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin" && !notch.keepsRunning) app.quit();
});

app.on("before-quit", () => {
  pet.stop();
  notch.stop();
  // Killing the host takes its shells with it — they are its children — but
  // asking first gives each one a chance to die cleanly rather than being
  // orphaned mid-write.
  void host.call("pty.closeAll").catch(() => {});
  host.stop();
  void mcpHost.stop();
  previews.disposeAll();
  // The iOS input helpers and any emulator oren booted.
  devices.close();
  // Before core: a machine working here is still using it.
  void machines.stop();
  // Saves any turn mid-stream and stops every agent adapter oren started.
  void core.stop();
});
