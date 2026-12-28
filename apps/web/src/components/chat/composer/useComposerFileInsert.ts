import { type ClipboardEvent, type RefObject, useEffect } from "react";
import { baseName, clipboardFilePaths, pathForFile, pathsAsText } from "~/lib/filePaths";
import { useMachine } from "~/loop/machines";
import {
  classifyAttachment,
  isAttachableFileKind,
  type ModelAttachmentSupport,
} from "../../../loop/modelAttachments";
import { useComposerDrops } from "../composerDrops";
import { pickFiles } from "../composerFiles";
import { type DroppedContent, fetchDroppedImage } from "../droppedContent";
import { pathsForAgent, reportFileProblem, whileShowing } from "./pathsForAgent";
import type { ChatComposerProps } from "./types";
import type { ComposerImages } from "./useComposerImages";
import type { ComposerPromptEditing } from "./useComposerPromptEditing";

/** Pasted, dropped and picked files. Returns the editor's paste handler. */
export function useComposerFileInsert({
  props,
  attachmentSupport,
  editing,
  images: { addComposerImages },
  attachFromPickerRef,
}: {
  props: ChatComposerProps;
  attachmentSupport: ModelAttachmentSupport;
  editing: ComposerPromptEditing;
  images: ComposerImages;
  attachFromPickerRef: RefObject<() => void>;
}) {
  const { environmentId, promptRef } = props;
  const { applyPromptReplacement, insertComposerTextAtEnd, readComposerSnapshot } = editing;
  const machine = useMachine(environmentId);

  /** Set apart from the words around it, at the cursor. */
  const insertText = (inserted: string) => {
    const at = Math.min(readComposerSnapshot().expandedCursor, promptRef.current.length);
    const before = promptRef.current.slice(0, at);
    const after = promptRef.current.slice(at);
    const text = `${before.length > 0 && !/\s$/.test(before) ? " " : ""}${inserted}${/^\s/.test(after) ? "" : " "}`;
    applyPromptReplacement(at, at, text);
  };

  /**
   * Files into the message, Delta's way: an image the model can read becomes
   * an image, inline at the cursor; anything else becomes its path, typed in
   * at the cursor, for the agent to read from its disk. `copiedPaths` are the
   * files copied in Finder / Explorer — for those the clipboard's `File`s are
   * often just icons, so an image is only taken when its real file came too.
   */
  const insertFiles = async (files: File[], copiedPaths: readonly string[]) => {
    const { images, paths, unreachable } = sortFiles(files, copiedPaths, attachmentSupport);
    for (const file of unreachable) {
      reportFileProblem(`Couldn't add ${file.name || "this file"}`, "It isn't saved on this computer, so there is no path to give the agent.");
    }
    if (images.length > 0) await addComposerImages(images);
    const readable = await pathsForAgent(paths, machine);
    if (readable && readable.length > 0) insertText(pathsAsText(readable));
  };

  const onComposerPaste = (event: ClipboardEvent<HTMLElement>) => {
    const data = event.clipboardData;
    const files = Array.from(data.files);
    if (files.length === 0 && !data.types.includes("Files")) return;
    // Rich text copied from an app (a document, a sheet) carries a rendered
    // picture of itself next to the text: the text is what was meant.
    const text = data.getData("text/plain");
    if (text.trim() !== "" && data.types.includes("text/html")) return;
    event.preventDefault();
    void clipboardFilePaths().then((copiedPaths) => insertFiles(files, copiedPaths));
  };

  // Dropped and picked files go in at the input's cursor, as pasted ones do.
  const insertChosenFiles = (files: File[]) => void insertFiles(files, []);

  const insertMention = (mention: string) => {
    if (mention === "") return;
    if (insertComposerTextAtEnd(`${mention} `, { ensureLeadingBoundary: true })) return;
    reportFileProblem("Unable to add to chat", "The input is busy; try again once it is ready.");
  };

  const insertContent = async ({ imageUrl, text }: DroppedContent) => {
    const image = imageUrl
      ? await whileShowing("Getting the image…", () => fetchDroppedImage(imageUrl, attachmentSupport))
      : null;
    if (image) await addComposerImages([image]);
    else if (text) insertText(text);
    else reportFileProblem("Couldn't add this", "There was no image or text in it that oren can use.");
  };

  useComposerDrops(
    { onFiles: insertChosenFiles, onMention: insertMention, onContent: (content) => void insertContent(content) },
    !props.readOnlyRow,
  );
  useEffect(() => {
    attachFromPickerRef.current = () => void pickFiles().then(insertChosenFiles);
  });

  return onComposerPaste;
}

/** Which files go in as images, which as their paths, and which have neither to give. */
function sortFiles(
  files: ReadonlyArray<File>,
  copiedPaths: readonly string[],
  attachmentSupport: ModelAttachmentSupport,
): { images: File[]; paths: string[]; unreachable: File[] } {
  const images: File[] = [];
  const paths: string[] = [];
  const unreachable: File[] = [];
  const isImage = (file: File) =>
    attachmentSupport.image && classifyAttachment(file.type, attachmentSupport).ok;
  if (copiedPaths.length > 0) {
    for (const path of copiedPaths) {
      const file = files.find((candidate) => candidate.name === baseName(path));
      if (file && isImage(file)) images.push(file);
      else paths.push(path);
    }
  } else {
    for (const file of files) {
      if (isImage(file)) {
        images.push(file);
        continue;
      }
      const path = pathForFile(file);
      if (path) paths.push(path);
      else if (isAttachableFileKind(file.type)) images.push(file);
      else unreachable.push(file);
    }
  }
  return { images, paths, unreachable };
}
