/** What is under oren's icon in the menu bar (apps/desktop/src/notch/menu.ts): the threads, each opening in oren, and a new job. */
import { useEffect, useState } from "react";

import { loopNotch, type NotchState } from "./bridge";
import { NewJob } from "./NewJob";
import { useHeight } from "./size";
import { ThreadList } from "./ThreadList";

const close = () => loopNotch()?.closeMenu();

function openThread(sessionId: string): void {
  loopNotch()?.openThread(sessionId);
  close();
}

function openOren(): void {
  loopNotch()?.openOren();
  close();
}

function useClosingKey(): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export function MenuPopup({ first }: { readonly first: NotchState }) {
  const [state, setState] = useState(first);
  const [isNew, setNew] = useState(false);
  const [withCopied, setWithCopied] = useState(false);
  const [body, height] = useHeight();
  useClosingKey();
  useEffect(() => loopNotch()?.onState(setState), []);
  useEffect(() => {
    if (height > 0) loopNotch()?.fitMenu(height);
  }, [height]);
  return (
    <main className="notch-menu" ref={body}>
      {isNew ? (
        <NewJob thread={null} files={[]} withCopied={withCopied} onCopied={setWithCopied} onClose={close} />
      ) : (
        <ThreadList state={state} onPick={openThread} onOpen={openThread} onNew={() => setNew(true)} onOpenOren={openOren} />
      )}
    </main>
  );
}
