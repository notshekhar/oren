/** What a person does to an app rather than in it: go back to a version it had, or delete it. */
import type { MiniApp } from "@oren/genui/app";
import { HistoryIcon, MoreHorizontalIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";

import type { LiveApp } from "../../loop/miniApps";
import { AlertDialog, AlertDialogClose, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogPopup, AlertDialogTitle } from "../ui/alert-dialog";
import { Button } from "../ui/button";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../ui/menu";
import { AppVersions } from "./AppVersions";
import { useAttempt } from "./useAttempt";

function DeleteApp(props: { readonly app: MiniApp; readonly remove: LiveApp["remove"]; readonly onDeleted: () => void; readonly onClose: () => void }) {
  const { isBusy, problem, attempt } = useAttempt();
  return (
    <AlertDialog onOpenChange={(isOpen) => !isOpen && props.onClose()} open>
      <AlertDialogPopup>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {props.app.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            The app and everything saved in it go to the Trash.
            {problem ? <span className="mt-2 block text-destructive-foreground">{problem}</span> : null}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="ghost" />}>Cancel</AlertDialogClose>
          <Button disabled={isBusy} onClick={() => attempt(props.remove, props.onDeleted)} variant="destructive">
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}

export function AppMenu(props: { readonly app: MiniApp; readonly live: LiveApp; readonly environmentId: string | null; readonly onDeleted: () => void }) {
  const [shown, setShown] = useState<"versions" | "delete" | null>(null);
  const close = () => setShown(null);
  return (
    <>
      <Menu>
        <MenuTrigger render={<Button aria-label="More" size="icon-xs" title="More" variant="ghost" />}>
          <MoreHorizontalIcon className="size-3.5" />
        </MenuTrigger>
        <MenuPopup align="end">
          <MenuItem onClick={() => setShown("versions")}>
            <HistoryIcon />
            Versions
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            className="text-destructive-foreground data-[highlighted]:bg-destructive/8 data-[highlighted]:text-destructive-foreground"
            onClick={() => setShown("delete")}
          >
            <Trash2Icon />
            Delete app
          </MenuItem>
        </MenuPopup>
      </Menu>
      {shown === "versions" ? <AppVersions app={props.app} environmentId={props.environmentId} live={props.live} onClose={close} /> : null}
      {shown === "delete" ? <DeleteApp app={props.app} onClose={close} onDeleted={props.onDeleted} remove={props.live.remove} /> : null}
    </>
  );
}
