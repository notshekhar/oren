import type { ScopedThreadRef } from "@loop/contracts";
import { useCallback } from "react";

import { readLocalApi } from "../../../localApi";
import { useMarkdownLinkActions } from "../../chatMarkdown/useMarkdownLinkActions";

/** A page's links open where the chat's own do: in the browser panel, else the system's browser. */
export function useOpenLink(thread: ScopedThreadRef | null): (url: string) => void {
  const { openExternalLinkInPreview } = useMarkdownLinkActions(thread ?? undefined);
  return useCallback(
    (url) => {
      void openExternalLinkInPreview(url).then((result) => {
        if (result._tag === "Failure") void readLocalApi()?.shell.openExternal(url);
      });
    },
    [openExternalLinkInPreview],
  );
}
