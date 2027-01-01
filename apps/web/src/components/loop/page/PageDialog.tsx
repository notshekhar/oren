/** A page over the whole window, as wide as it likes to be. */
import { XIcon } from "lucide-react";
import { useEffect } from "react";
import { useEffectEvent } from "~/hooks/useEffectEvent";
import { createPortal } from "react-dom";

import { Button } from "../../ui/button";
import { PageFrame, type PageFrameProps } from "./PageFrame";

export function PageDialog({ onClose, ...page }: Omit<PageFrameProps, "onEscape"> & { readonly onClose: () => void }) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    onClose();
  });
  useEffect(() => {
    // Before the composer hears it: Escape there stops the agent.
    const listen = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listen, true);
    return () => window.removeEventListener("keydown", listen, true);
  }, []);

  // Portaled: in place, the sidebar would lie over it.
  return createPortal(
    <div
      aria-label={page.title}
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6 [-webkit-app-region:no-drag]"
      role="dialog"
    >
      <button aria-label="Close" className="absolute inset-0" onClick={onClose} type="button" />
      <div className="relative flex max-h-full w-full max-w-[1200px] flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl">
        <div className="flex shrink-0 items-center gap-3 border-border border-b py-2 pr-2 pl-4">
          <span className="min-w-0 flex-1 truncate font-medium text-[13px]">{page.title}</span>
          <Button aria-label="Close" autoFocus onClick={onClose} size="icon-xs" variant="ghost">
            <XIcon />
          </Button>
        </div>
        <div className="min-h-0 overflow-y-auto p-4">
          <PageFrame {...page} onEscape={onClose} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
