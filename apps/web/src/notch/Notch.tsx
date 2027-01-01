/** The notch: a strip that grows into a card when there is something to say, or when somebody asks. */
import { type CSSProperties, type Dispatch, type DragEvent, type PointerEvent, type RefObject, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";

import { useEffectEvent } from "../hooks/useEffectEvent";
import { AskCard } from "./AskCard";
import { loopNotch, type NotchState } from "./bridge";
import { DoneCard } from "./DoneCard";
import { DropCard } from "./DropCard";
import { type Action, endingOf, firstModel, headlineOf, type Model, reduce, type View, viewOf } from "./model";
import { NewJob } from "./NewJob";
import { openWidth, shapeOf, useDrawnShape, useHeight } from "./size";
import { Strip } from "./Strip";
import { ThreadList } from "./ThreadList";

/** Passing over the notch on the way to the menu bar is not asking for it. */
const HOVER_MS = 50;
/** A pointer that slips off the edge comes back. */
const LEAVE_MS = 120;

/** A card that has only just come down by itself isn't what a press elsewhere was about: nobody has seen it yet. */
const UNSEEN_MS = 1500;

/** What the shell says, and the keys. `onPress`: the mouse was pressed elsewhere. */
function useNews(send: Dispatch<Action>, onPress: () => void): void {
  const press = useEffectEvent(onPress);
  useEffect(() => {
    const notch = loopNotch();
    if (!notch) return;
    const close = () => send({ type: "close" });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    const stops = [
      notch.onState((state) => send({ type: "state", state })),
      notch.onSummon((what) => send({ type: "summon", what })),
      notch.onPressElsewhere(() => press()),
    ];
    return () => {
      window.removeEventListener("keydown", onKey);
      for (const stop of stops) stop();
    };
  }, [send, press]);
}

/** When what is open came up. */
function useOpenedAt(what: string): RefObject<number> {
  const at = useRef(0);
  useEffect(() => {
    at.current = Date.now();
  }, [what]);
  return at;
}

/** Opens under a pointer that stays, and closes behind one that leaves. On a Mac the shell says where it is, elsewhere the page hears it. */
function useHover(send: Dispatch<Action>, isHeardHere: boolean) {
  const [isOver, setOver] = useState(false);
  useEffect(() => (isHeardHere ? undefined : loopNotch()?.onPointer(setOver)), [isHeardHere]);
  useEffect(() => {
    const timer = setTimeout(() => send({ type: "hover", on: isOver }), isOver ? HOVER_MS : LEAVE_MS);
    return () => clearTimeout(timer);
  }, [isOver, send]);
  const handlers = isHeardHere ? { onPointerEnter: () => setOver(true), onPointerLeave: () => setOver(false) } : {};
  return { isOver, handlers };
}

/** As long as .leaving takes in notch.css. */
const FADE_MS = 90;

/** What is drawn in the notch: what is open, and for a moment what just was, which fades as the notch closes over it. */
function useShownView(view: View): View {
  const [shown, setShown] = useState(view);
  const isClosed = view.kind === "closed";
  if (!isClosed && shown !== view) setShown(view);
  useEffect(() => {
    if (!isClosed) return;
    const timer = setTimeout(() => setShown(view), FADE_MS);
    return () => clearTimeout(timer);
  }, [isClosed, view]);
  return isClosed ? shown : view;
}

const isField = (target: EventTarget): boolean => target instanceof Element && target.closest("input, textarea") !== null;

/** The keyboard is the app's in front until the person clicks into a field here, or asked for one with the shortcut. */
function useKeyboard(view: View, isWriting: boolean, send: Dispatch<Action>) {
  const hasIt = useRef(false);
  const take = useCallback((on: boolean) => {
    if (hasIt.current === on) return;
    hasIt.current = on;
    loopNotch()?.takeKeyboard(on);
    send({ type: "typing", on });
  }, [send]);
  const isWanted = view.kind === "new" || isWriting;
  const isClosed = view.kind === "closed";
  useEffect(() => {
    if (isWanted) take(true);
    if (isClosed) take(false);
  }, [isWanted, isClosed, take]);
  return (event: PointerEvent) => {
    if (isField(event.target)) take(true);
  };
}

function Body({ model, view, send, isOver }: { readonly model: Model; readonly view: View; readonly send: Dispatch<Action>; readonly isOver: boolean }) {
  const { state, files, sendTo, withCopied, picked, summoned } = model;
  const open = (sessionId: string, onChanges = false) => {
    loopNotch()?.openThread(sessionId, onChanges);
    send({ type: "close" });
  };
  switch (view.kind) {
    case "ask": {
      const { thread, waiting } = view;
      return <AskCard key={thread.prompt.id} thread={thread} waiting={waiting} onLater={() => send({ type: "later", promptId: thread.prompt.id })} onOpen={() => open(thread.id)} />;
    }
    case "done": {
      const { thread } = view;
      return <DoneCard key={endingOf(thread)} thread={thread} goesAway={!isOver && picked === null && summoned === null} onPass={() => send({ type: "pass", thread })} onOpen={(onChanges) => open(thread.id, onChanges)} />;
    }
    case "list":
      return (
        <ThreadList
          state={state}
          onPick={(sessionId) => send({ type: "pick", sessionId })}
          onOpen={open}
          onNew={() => send({ type: "summon", what: "new" })}
          onWriting={(on) => send({ type: "writing", on })}
          onOpenOren={() => {
            loopNotch()?.openOren();
            send({ type: "close" });
          }}
        />
      );
    case "new": {
      const thread = [...state.asking, ...state.working, ...state.finished].find(({ id }) => id === sendTo) ?? null;
      return <NewJob thread={thread} files={files} withCopied={withCopied} onCopied={(on) => send({ type: "copied", on })} onClose={() => send({ type: "close" })} />;
    }
    case "drop":
      return <DropCard state={state} onDrop={(dropped, to) => send({ type: "drop", files: dropped, sendTo: to })} />;
    case "closed":
      return null;
  }
}

/** The pointer is off the window once nothing is under it any more. */
const hasLeft = ({ relatedTarget }: DragEvent): boolean => relatedTarget === null;

export function Notch({ first }: { readonly first: NotchState }) {
  const [model, send] = useReducer(reduce, first, firstModel);
  const { place } = model.state;
  const { isOver, handlers } = useHover(send, place.kind === "pill");
  const [body, bodyHeight] = useHeight();
  const view = useMemo(() => viewOf(model), [model]);
  const shown = useShownView(view);
  const takeKeyboard = useKeyboard(view, model.isWriting, send);
  const headline = headlineOf(model.state);
  const openedAt = useOpenedAt("thread" in view ? `${view.kind} ${view.thread.id}` : view.kind);
  useNews(send, () => {
    const cameByItself = (view.kind === "ask" || view.kind === "done") && model.picked === null && !isOver;
    if (!cameByItself || Date.now() - openedAt.current > UNSEEN_MS) send({ type: "close" });
  });
  const { width, height, ear } = useDrawnShape(shapeOf(view, headline, place, bodyHeight));
  return (
    <main
      className={`notch ${place.kind === "notch" ? "around" : place.kind} ${view.kind === "closed" ? "" : "open"} ${width === 0 ? "away" : ""}`}
      style={{ width, height, "--ear": `${ear}px` } as CSSProperties}
      {...handlers}
      onPointerDownCapture={takeKeyboard}
      onDragEnter={() => send({ type: "drag", on: true })}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => hasLeft(event) && send({ type: "drag", on: false })}
    >
      <div className="shape">
        <Strip headline={headline} height={place.height} />
        <div ref={body} className={`body ${shown === view ? "" : "leaving"}`} style={{ width: openWidth(shown, place) }}>
          <Body model={model} view={shown} send={send} isOver={isOver} />
        </div>
      </div>
    </main>
  );
}
