import { type RefObject, useCallback, useEffect, useRef } from "react";
import type { ThreadId } from "@loop/contracts";
import { inlineImageToken } from "@loop/shared/composerInlineTokens";
import { toastManager } from "../../ui/toast";
import { acceptAttachments, prepareAttachments } from "./prepareAttachments";
import { expandDraftImage } from "./expandDraftImage";
import type { InsertionSpot } from "./insertionSpot";
import type { ChatComposerProps } from "./types";
import type { ComposerDraft } from "./useComposerDraft";
import type { ComposerModel } from "./useComposerModel";

/** The images on the message: taking new ones in, and the chips that stand for them. */
export function useComposerImages({
  props,
  draft,
  model,
  pendingImageCompressionsRef,
}: {
  props: ChatComposerProps;
  draft: ComposerDraft;
  model: ComposerModel;
  pendingImageCompressionsRef: RefObject<Map<ThreadId, number>>;
}) {
  const { activePendingProgress, activeThreadId, composerImagesRef } = props;
  const { onExpandImage, pendingUserInputs, setThreadError } = props;
  const { addComposerImage, addComposerImagesToDraft, inlinedImageIds, removeComposerImage } =
    draft;
  const { attachmentSupport, selectedModel } = model;
  /** Images this composer placed inline, so a chip deleted from the prompt drops its image. */
  const inlineImageIdsRef = useRef<Set<string>>(new Set());

  /** Images go inline in the prompt, as in Delta, at the spot they were added to. */
  const addComposerImages = async (files: File[], spot: InsertionSpot) => {
    if (!activeThreadId || files.length === 0) return;
    if (pendingUserInputs.length > 0) {
      toastManager.add({
        type: "error",
        title: "Attach files after answering plan questions.",
      });
      return;
    }
    // Captured before the awaits below: the user may switch threads while a
    // large image is being compressed, and the attachments and errors belong
    // to the thread the paste happened in.
    const threadId = activeThreadId;

    // Validation happens synchronously so concurrent pastes see each other:
    // accepted files reserve their attachment slots (via the pending counter)
    // before the first await, keeping the total under the limit.
    const pendingCount = pendingImageCompressionsRef.current.get(threadId) ?? 0;
    const { acceptedFiles, error } = acceptAttachments(files, {
      support: attachmentSupport,
      selectedModel,
      reservedCount: composerImagesRef.current.length + pendingCount,
    });
    setThreadError(threadId, error);
    if (acceptedFiles.length === 0) return;

    pendingImageCompressionsRef.current.set(threadId, pendingCount + acceptedFiles.length);
    try {
      const { attachments, error: compressionError } = await prepareAttachments(acceptedFiles);
      if (attachments.length === 1 && attachments[0]) {
        addComposerImage(attachments[0]);
      } else if (attachments.length > 1) {
        addComposerImagesToDraft(attachments);
      }
      const inline = attachments.filter((image) => image.type === "image");
      if (inline.length > 0 && !activePendingProgress) {
        for (const image of inline) inlineImageIdsRef.current.add(image.id);
        spot.insert(inline.map((image) => inlineImageToken(image.id)).join(""));
      }
      // Only failures are reported here. Success must not pass `null`: by
      // now other work (a failed send, an overlapping paste) may have set a
      // thread error this call knows nothing about, and clearing it would
      // swallow that message.
      if (compressionError !== null) {
        setThreadError(threadId, compressionError);
      }
    } finally {
      const remaining =
        (pendingImageCompressionsRef.current.get(threadId) ?? 0) - acceptedFiles.length;
      if (remaining > 0) {
        pendingImageCompressionsRef.current.set(threadId, remaining);
      } else {
        pendingImageCompressionsRef.current.delete(threadId);
      }
    }
  };

  // An inline image lives in the prompt: deleting its chip removes it.
  useEffect(() => {
    if (inlineImageIdsRef.current.size === 0) return;
    const placed = new Set(inlinedImageIds);
    for (const id of inlineImageIdsRef.current) {
      if (placed.has(id)) continue;
      inlineImageIdsRef.current.delete(id);
      if (composerImagesRef.current.some((image) => image.id === id)) removeComposerImage(id);
    }
  }, [inlinedImageIds, composerImagesRef, removeComposerImage]);

  const openComposerImage = useCallback(
    (imageId: string) => expandDraftImage(composerImagesRef.current, imageId, onExpandImage),
    [composerImagesRef, onExpandImage],
  );

  return { addComposerImages, openComposerImage };
}

export type ComposerImages = ReturnType<typeof useComposerImages>;
