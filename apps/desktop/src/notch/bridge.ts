/** The notch in the preload: what its page, and oren's own window, can ask of the shell. */
import { ipcRenderer } from "electron";

import { NOTCH_CHANNELS, type NotchSettings, type NotchSettingsView, type NotchState, type Size, type Summons, type UncommittedRepo } from "./protocol.js";

export type NotchBridge = ReturnType<typeof notchBridge>;

function hear<T>(channel: string, listener: (payload: T) => void): () => void {
  const handler = (_event: unknown, payload: T) => listener(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.off(channel, handler);
}

export function notchBridge() {
  return {
    /** The page listens: the state comes now, and after every change. */
    ready: (): void => ipcRenderer.send(NOTCH_CHANNELS.ready),
    onState: (listener: (state: NotchState) => void) => hear(NOTCH_CHANNELS.state, listener),
    onSummon: (listener: (what: Summons) => void) => hear(NOTCH_CHANNELS.summon, listener),
    onPressElsewhere: (listener: () => void) => hear(NOTCH_CHANNELS.pressElsewhere, listener),
    /** macOS, where the page itself isn't told of a pointer over a window that is not in front. */
    onPointer: (listener: (isOver: boolean) => void) => hear(NOTCH_CHANNELS.pointer, listener),
    /** How large the notch is going to be, and the room it needs on its way there; null for none. */
    fit: (size: Size, room: Size | null): void => ipcRenderer.send(NOTCH_CHANNELS.fit, size, room),
    fitMenu: (height: number): void => ipcRenderer.send(NOTCH_CHANNELS.fitMenu, height),
    closeMenu: (): void => ipcRenderer.send(NOTCH_CHANNELS.closeMenu),
    /** Only while the person types into it. */
    takeKeyboard: (on: boolean): void => ipcRenderer.send(NOTCH_CHANNELS.takeKeyboard, on),
    /** The text on the clipboard. */
    copied: (): Promise<string> => ipcRenderer.invoke(NOTCH_CHANNELS.copied),
    /** No cards until then; null for cards again. */
    quiet: (until: number | null): void => ipcRenderer.send(NOTCH_CHANNELS.quiet, until),
    /** The person has seen how these threads ended. */
    forget: (sessionIds: readonly string[]): void => ipcRenderer.send(NOTCH_CHANNELS.forget, sessionIds),
    /** What the thread's last turn changed. */
    commit: (sessionId: string, message: string): Promise<void> => ipcRenderer.invoke(NOTCH_CHANNELS.commit, sessionId, message),
    /** The repositories with changes of the last days. */
    uncommitted: (): Promise<readonly UncommittedRepo[]> => ipcRenderer.invoke(NOTCH_CHANNELS.uncommitted),
    /** Files of one of those. */
    commitIn: (folder: string, files: readonly string[], message: string): Promise<void> => ipcRenderer.invoke(NOTCH_CHANNELS.commitIn, folder, files, message),
    openThread: (sessionId: string, onChanges = false): void => ipcRenderer.send(NOTCH_CHANNELS.openThread, sessionId, onChanges),
    openOren: (): void => ipcRenderer.send(NOTCH_CHANNELS.openOren),
    /** Said by oren's own window: the thread it is on. */
    showing: (sessionId: string | null): void => ipcRenderer.send(NOTCH_CHANNELS.showing, sessionId),
    /** Heard by oren's own window: these were seen in the notch. */
    onSeen: (listener: (sessionIds: readonly string[]) => void) => hear(NOTCH_CHANNELS.seen, listener),
    /** Null on a desktop that lets no app place a window. */
    settings: (): Promise<NotchSettingsView | null> => ipcRenderer.invoke(NOTCH_CHANNELS.settings),
    save: (changes: Partial<NotchSettings>): Promise<void> => ipcRenderer.invoke(NOTCH_CHANNELS.saveSettings, changes),
    onSettings: (listener: (view: NotchSettingsView) => void) => hear(NOTCH_CHANNELS.settingsChanged, listener),
  };
}
