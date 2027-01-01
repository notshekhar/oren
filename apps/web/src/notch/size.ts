/** How large the notch is, closed and open, and the room its window has to have for it. */
import { type RefObject, useEffect, useRef, useState } from "react";

import { loopNotch, type NotchPlace, type Size } from "./bridge";
import type { Headline, View } from "./model";

/** On each side of a Mac's own notch: room for three marks, and for "2 working". */
const WING = 92;
/** Where there is no notch to go around. */
const BAR_WIDTH = 176;
/** Just the o. */
const IDLE_WIDTH = 44;

/** The curve on each side that runs into the screen's edge, as a Mac's own notch has it. */
const EAR = 8;
const OPEN_EAR = 14;

/** What is drawn: the notch, and beside it its two ears. */
export interface Shape extends Size {
  readonly ear: number;
}

const OPEN_WIDTH: Readonly<Record<Exclude<View["kind"], "closed">, number>> = { ask: 430, done: 430, list: 430, drop: 430, new: 470 };

/** The strip stays as wide as it was, or wider. */
export function openWidth({ kind }: View, { notchWidth }: NotchPlace): number {
  return kind === "closed" ? 0 : Math.max(OPEN_WIDTH[kind], notchWidth + 2 * WING);
}

/** Null for none at all. */
export function shapeOf(view: View, headline: Headline, place: NotchPlace, bodyHeight: number): Shape | null {
  const { kind, notchWidth, height, stays } = place;
  const hangs = kind !== "pill";
  if (view.kind !== "closed") return { width: openWidth(view, place), height: height + bodyHeight, ear: hangs ? OPEN_EAR : 0 };
  // A pill is only there for news; what it would say at other times, the tray's list says.
  if (!stays) return null;
  const isAround = kind === "notch";
  // Behind the Mac's own notch, where ears would show beside it.
  if (headline.tone === "idle") return { width: isAround ? notchWidth : IDLE_WIDTH, height, ear: 0 };
  return { width: isAround ? notchWidth + 2 * WING : BAR_WIDTH, height, ear: hangs ? EAR : 0 };
}

/** As long as notch.css takes to change the size. */
const MOVES_MS = 280;
/** A frame: there has to be room before anything is drawn there. */
const FRAME_MS = 17;

const NOTHING: Shape = { width: 0, height: 0, ear: 0 };
const roomFor = ({ width, height, ear }: Shape): Size => ({ width: width + 2 * ear, height });
const larger = (a: Size, b: Size): Size => ({ width: Math.max(a.width, b.width), height: Math.max(a.height, b.height) });

/** The shape to draw, one step behind its room, which grows before it and shrinks after it. */
export function useDrawnShape(wanted: Shape | null): Shape {
  const [drawn, setDrawn] = useState(NOTHING);
  const before = useRef<Size>(NOTHING);
  const isNone = wanted === null;
  const { width, height, ear } = wanted ?? NOTHING;
  useEffect(() => {
    const next = { width, height, ear };
    const size = roomFor(next);
    const room = larger(before.current, size);
    before.current = size;
    const notch = loopNotch();
    if (room.width > 0) notch?.fit(size, room);
    const draw = setTimeout(() => setDrawn(next), FRAME_MS);
    const settle = setTimeout(() => notch?.fit(size, isNone ? null : size), FRAME_MS + MOVES_MS);
    return () => {
      clearTimeout(draw);
      clearTimeout(settle);
    };
  }, [width, height, ear, isNone]);
  return drawn;
}

/** The height of what is open, as it is laid out. */
export function useHeight(): readonly [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(() => setHeight(ref.current?.offsetHeight ?? 0));
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, height];
}
