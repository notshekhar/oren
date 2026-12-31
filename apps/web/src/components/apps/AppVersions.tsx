/** The versions an app had, with how each looked, to go back to one. */
import type { AppVersion, MiniApp } from "@oren/genui/app";
import { useEffect, useState } from "react";

import { useTheme } from "~/hooks/useTheme";
import { formatRelativeTimeLabel } from "~/timestampFormat";
import { appPictureUrl, type LiveApp } from "../../loop/miniApps";
import { Button } from "../ui/button";
import { Dialog, DialogDescription, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "../ui/dialog";
import { useAttempt } from "./useAttempt";

interface Shown extends Pick<AppVersion, "version" | "name" | "pictures"> {
  readonly at: number;
}

function VersionTile(props: { readonly shown: Shown; readonly environmentId: string | null; readonly isBusy: boolean; readonly onRestore: (() => void) | null }) {
  const { version, name, at } = props.shown;
  const { resolvedTheme } = useTheme();
  return (
    <li className="flex min-w-0 flex-col gap-2" data-app-version={version}>
      <span className="block aspect-[3/4] overflow-hidden rounded-xl border border-border bg-muted/30">
        <img alt="" className="w-full" draggable={false} src={appPictureUrl(props.shown, resolvedTheme, props.environmentId)} />
      </span>
      <span className="px-0.5 text-[12px] leading-snug">
        <span className="block truncate font-medium text-foreground">{name}</span>
        <span className="block truncate text-muted-foreground">
          Version {version}, {formatRelativeTimeLabel(new Date(at).toISOString())}
        </span>
      </span>
      {props.onRestore ? (
        <Button disabled={props.isBusy} onClick={props.onRestore} size="xs" variant="outline">
          Go back to this
        </Button>
      ) : (
        <span className="flex h-6 items-center justify-center text-[12px] text-muted-foreground">The one you have</span>
      )}
    </li>
  );
}

export function AppVersions(props: { readonly app: MiniApp; readonly live: LiveApp; readonly environmentId: string | null; readonly onClose: () => void }) {
  const { app, environmentId, onClose } = props;
  const { readVersions, restore } = props.live;
  const [versions, setVersions] = useState<readonly AppVersion[]>([]);
  const { isBusy, problem, attempt } = useAttempt();
  const [reading, setReading] = useState<string | null>("Looking for older versions…");
  // Again when the agent saves one while this is open.
  useEffect(() => {
    void readVersions().then(
      (read) => {
        setVersions(read);
        setReading(read.length === 0 ? "No older versions yet. Each time the app is changed, the one before is kept here." : null);
      },
      (cause: unknown) => setReading(cause instanceof Error ? cause.message : String(cause)),
    );
  }, [readVersions, app.version]);

  return (
    <Dialog onOpenChange={(isOpen) => !isOpen && onClose()} open>
      <DialogPopup className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Versions of {app.name}</DialogTitle>
          <DialogDescription>Going back changes how the app looks and works. What you saved in it stays.</DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <ul className="grid grid-cols-3 gap-4 pb-1">
            <VersionTile environmentId={environmentId} isBusy={isBusy} onRestore={null} shown={{ ...app, at: app.updatedAt }} />
            {versions.map((version) => (
              <VersionTile environmentId={environmentId} isBusy={isBusy} key={version.version} onRestore={() => attempt(() => restore(version.version), onClose)} shown={version} />
            ))}
          </ul>
          {isBusy ? <p className="mt-3 animate-pulse text-muted-foreground text-xs">Trying it with your data…</p> : null}
          {problem ?? reading ? <p className={problem ? "mt-3 text-destructive-foreground text-xs" : "mt-3 text-muted-foreground text-xs"}>{problem ?? reading}</p> : null}
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
