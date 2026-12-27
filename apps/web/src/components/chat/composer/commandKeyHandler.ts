import type { SubmitKey } from "@loop/contracts/settings";
import {
  hasSubmitModifier,
  isComposingKey,
  shouldComposerEscapeInterrupt,
  shouldSubmitComposerOnEnter,
} from "../../../composer-logic";
import { hasBlockingOverlay } from "./floatingLayers";
import type { ChatComposerProps } from "./types";
import type { ComposerCommandMenuState } from "./useComposerCommandMenu";
import type { ComposerMenuSelection } from "./useComposerMenuSelection";
import type { ComposerPromptEditing } from "./useComposerPromptEditing";
import type { ComposerStatus } from "./useComposerStatus";
import type { ComposerSubmit } from "./useComposerSubmit";

/** The keys the editor hands over: they steer an open menu, send, or stop the turn. */
export function makeCommandKeyHandler({
  props,
  status,
  editing,
  menu,
  selection,
  submit,
  submitKey,
  isComposerModelPickerOpen,
  isStashMenuOpen,
}: {
  props: ChatComposerProps;
  status: ComposerStatus;
  editing: ComposerPromptEditing;
  menu: ComposerCommandMenuState;
  selection: ComposerMenuSelection;
  submit: ComposerSubmit;
  submitKey: SubmitKey;
  isComposerModelPickerOpen: boolean;
  isStashMenuOpen: boolean;
}) {
  const { activePendingProgress, pendingUserInputs, phase, projectSelectionRequired } = props;
  const { isComposerApprovalState } = status;
  const { resolveActiveComposerTrigger } = editing;
  const { activeComposerMenuItemRef, composerMenuItemsRef, composerMenuOpenRef } = menu;
  const { nudgeComposerMenuHighlight, onSelectComposerItem } = selection;
  const { interruptFromEscape, submitComposer } = submit;

  const handleComposerEscape = (event: KeyboardEvent): boolean => {
    const interrupts = shouldComposerEscapeInterrupt({
      isRunning: phase === "running",
      hasBlockingOverlay: hasBlockingOverlay({
        isComposerApprovalState,
        pendingUserInputCount: pendingUserInputs.length,
        activePendingProgress,
        projectSelectionRequired,
        isComposerModelPickerOpen,
        isStashMenuOpen,
      }),
      isComposing: isComposingKey(event),
    });
    if (interrupts) interruptFromEscape();
    return interrupts;
  };

  return (
    key: "ArrowDown" | "ArrowUp" | "Enter" | "Tab" | "Escape",
    event: KeyboardEvent,
  ) => {
    const { trigger } = resolveActiveComposerTrigger();
    const menuIsActive = composerMenuOpenRef.current || trigger !== null;
    if (menuIsActive) {
      const currentItems = composerMenuItemsRef.current;
      const selectedItem = activeComposerMenuItemRef.current ?? currentItems[0];
      if (key === "ArrowDown" && currentItems.length > 0) {
        nudgeComposerMenuHighlight("ArrowDown");
        return true;
      }
      if (key === "ArrowUp" && currentItems.length > 0) {
        nudgeComposerMenuHighlight("ArrowUp");
        return true;
      }
      if ((key === "Enter" || key === "Tab") && selectedItem) {
        onSelectComposerItem(selectedItem);
        return true;
      }
      // The trigger menu closes on Escape; the turn is not the user's target
      // while a picker is open in front of them.
      if (key === "Escape") return false;
    }
    if (
      key === "Enter" &&
      shouldSubmitComposerOnEnter({
        submitKey,
        shiftKey: event.shiftKey,
        submitModifier: hasSubmitModifier(event),
      })
    ) {
      submitComposer();
      return true;
    }
    if (key === "Escape") {
      return handleComposerEscape(event);
    }
    return false;
  };
}
