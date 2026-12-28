import { beforeEach, describe, expect, it } from "vitest";

import { acceptedEffect, listenForComposerDrops } from "./composerDrops";
import { COMPOSER_MENTION_DRAG_TYPE } from "./composerMentionDrag";

const COLUMN = "[data-chat-column]";
const INPUT_ROW = "[data-chat-composer-input-row]";
const TEXT_FIELD = "input, textarea, [contenteditable='true']";

/** A window whose events are aimed at whatever `inside` says is under the pointer. */
class FakeWindow extends EventTarget {
  inside: string[] = [];
  closest(selector: string) {
    return this.inside.includes(selector) ? this : null;
  }
}

function dragOf(data: Record<string, string>, files: File[] = [], effectAllowed = "all") {
  const types = [...(files.length > 0 ? ["Files"] : []), ...Object.keys(data)];
  return { types, files, effectAllowed, dropEffect: "none", getData: (type: string) => data[type] ?? "" };
}

let view: FakeWindow;
let marks: Set<string>;
let got: unknown[];

function send(type: string, dataTransfer?: ReturnType<typeof dragOf>) {
  const event = Object.assign(new Event(type, { cancelable: true }), { dataTransfer, relatedTarget: null });
  view.dispatchEvent(event);
  return event;
}

function dragAndDrop(transfer: ReturnType<typeof dragOf>) {
  send("dragenter", transfer);
  const over = send("dragover", transfer);
  // The system only delivers a drop the page said yes to.
  if (over.defaultPrevented) send("drop", transfer);
  return over.defaultPrevented;
}

beforeEach(() => {
  view = new FakeWindow();
  marks = new Set();
  got = [];
  listenForComposerDrops(
    {
      onFiles: (files) => got.push(files.map((file) => file.name)),
      onMention: (mention) => got.push(mention),
      onContent: (content) => got.push(content),
    },
    { setAttribute: (name: string) => void marks.add(name), removeAttribute: (name: string) => void marks.delete(name) },
    view as unknown as Window,
  );
});

describe("dropping on the window", () => {
  it("adds files let go anywhere, text fields included", () => {
    const files = dragOf({}, [new File(["a"], "notes.txt")]);
    dragAndDrop(files);
    view.inside = [TEXT_FIELD];
    dragAndDrop(files);
    expect(got).toEqual([["notes.txt"], ["notes.txt"]]);
  });

  it("adds a link or text let go on the conversation or the input, which the editor would throw away", () => {
    const link = dragOf({ "text/uri-list": "https://oren.dev/", "text/plain": "https://oren.dev/" });
    view.inside = [COLUMN];
    dragAndDrop(link);
    view.inside = [COLUMN, INPUT_ROW, TEXT_FIELD];
    dragAndDrop(dragOf({ "text/plain": "some words" }));
    expect(got).toEqual([
      { imageUrl: null, text: "https://oren.dev/" },
      { imageUrl: null, text: "some words" },
    ]);
  });

  it("leaves text to another text field, and refuses it away from the conversation", () => {
    view.inside = [COLUMN, TEXT_FIELD];
    expect(dragAndDrop(dragOf({ "text/plain": "some words" }))).toBe(false);
    view.inside = [];
    expect(dragAndDrop(dragOf({ "text/plain": "some words" }))).toBe(false);
    expect(got).toEqual([]);
  });

  it("mentions a file tree row let go anywhere on the conversation, but not back on the tree", () => {
    const row = dragOf({ [COMPOSER_MENTION_DRAG_TYPE]: "[a.md](a.md)", "text/plain": "a.md" }, [], "move");
    send("dragstart");
    expect(dragAndDrop(row)).toBe(false);
    view.inside = [COLUMN];
    send("dragstart");
    expect(dragAndDrop(row)).toBe(true);
    expect(row.dropEffect).toBe("move");
    expect(got).toEqual(["[a.md](a.md)"]);
  });

  it("takes a picture out of a reply only when it is let go on the input", () => {
    const picture = dragOf({}, [new File(["a"], "shot.png")]);
    view.inside = [COLUMN];
    send("dragstart");
    expect(dragAndDrop(picture)).toBe(false);
    view.inside = [COLUMN, INPUT_ROW];
    expect(dragAndDrop(picture)).toBe(true);
    expect(got).toEqual([["shot.png"]]);
  });

  it("shows where it would land only while it would", () => {
    const files = dragOf({}, [new File(["a"], "notes.txt")]);
    send("dragover", files);
    expect([...marks]).toEqual(["data-file-drag", "data-composer-drop"]);
    send("dragleave", files);
    expect(marks.size).toBe(0);
    send("dragover", files);
    send("drop", files);
    expect(marks.size).toBe(0);
  });
});

describe("a file dragged in", () => {
  it("is copied wherever its source allows that", () => {
    expect((["all", "copy", "copyLink", "copyMove", "uninitialized"] as const).map(acceptedEffect)).toEqual(Array(5).fill("copy"));
  });

  it("is taken from a source that allows no copy, instead of being refused", () => {
    expect(acceptedEffect("move")).toBe("move");
    expect(acceptedEffect("linkMove")).toBe("move");
    expect(acceptedEffect("link")).toBe("link");
  });
});
