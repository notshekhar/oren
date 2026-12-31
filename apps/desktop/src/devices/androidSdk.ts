/**
 * Where the Android SDK's `adb` and `emulator` are. Same search as t3code's
 * device host: ANDROID_HOME / ANDROID_SDK_ROOT, Android Studio's default
 * folders, then an `adb` on PATH (whose SDK is two folders up).
 *
 * A stale ANDROID_HOME can name a partial SDK while a usable one sits
 * elsewhere, so a complete SDK wins, then one with adb (enough for a phone).
 */
import { existsSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join } from "node:path";

export interface AndroidTools {
  readonly root: string | null;
  readonly adb: string | null;
  readonly emulator: string | null;
}

/** What Windows ends a program's name with. */
const EXE = process.platform === "win32" ? ".exe" : "";

function inspect(root: string): AndroidTools {
  const adb = join(root, "platform-tools", `adb${EXE}`);
  const emulator = join(root, "emulator", `emulator${EXE}`);
  return { root, adb: existsSync(adb) ? adb : null, emulator: existsSync(emulator) ? emulator : null };
}

function sdkOfAdbOnPath(path: string): AndroidTools | null {
  for (const folder of path.split(delimiter)) {
    if (!folder) continue;
    const adb = join(folder, `adb${EXE}`);
    if (!existsSync(adb)) continue;
    const sdk = inspect(dirname(dirname(realpathSync(adb))));
    // A Homebrew adb lives outside any SDK: use it as it is.
    return sdk.adb ? sdk : { root: null, adb, emulator: null };
  }
  return null;
}

export function findAndroidTools(env: NodeJS.ProcessEnv): AndroidTools {
  const home = env["HOME"] ?? homedir();
  const roots = [env["ANDROID_HOME"], env["ANDROID_SDK_ROOT"]]
    .map((root) => root?.trim())
    .filter((root): root is string => !!root)
    .concat([join(home, "Library", "Android", "sdk"), join(home, "Android", "Sdk"), join(home, "AppData", "Local", "Android", "Sdk")]);
  const found = roots.map(inspect);
  return (
    found.find((sdk) => sdk.adb && sdk.emulator) ??
    found.find((sdk) => sdk.adb) ??
    sdkOfAdbOnPath(env["PATH"] ?? "") ??
    found.find((sdk) => sdk.emulator) ?? { root: null, adb: null, emulator: null }
  );
}
