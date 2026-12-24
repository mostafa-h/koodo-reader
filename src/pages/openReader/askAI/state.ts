/** Whether Ask AI is open in the reader, and about which text. */
import { create } from "zustand";
import { useAppStore } from "../../../store/useAppStore";
import { ConfigService } from "../../../utils/core";
import { PHONE_QUERY, useMediaQuery } from "../../../utils/hooks/useMediaQuery";

interface AskAI {
  isOpen: boolean;
  /** The selected text; `id` tells the same text asked about twice apart. */
  asked: { id: number; text: string };
}

const useState = create<AskAI>(() => ({
  isOpen: false,
  asked: { id: 0, text: "" },
}));

export const openAskAI = (range: Range) => {
  const text = range.toString().trim();
  if (!text) return;
  useState.setState(({ asked }) => ({
    isOpen: true,
    asked: { id: asked.id + 1, text },
  }));
};

/** False when it wasn't open. */
export const closeAskAI = (): boolean => {
  if (!useState.getState().isOpen) return false;
  useState.setState({ isOpen: false });
  return true;
};

export const useIsAskAIOpen = () => useState((s) => s.isOpen);
export const useAskedText = () => useState((s) => s.asked);

/** Whether an AI model is picked, so Ask AI can answer. */
export const useCanAskAI = () =>
  useAppStore((s) => !!s.manager.assistants?.length);

/** Whether it would be pinned; a phone has no room for that. */
export const useIsPinned = () => {
  const isPhone = useMediaQuery(PHONE_QUERY);
  return useAppStore((s) => s.reader.isDockedRight) && !isPhone;
};

/** Whether Ask AI is pinned to the right side of the window now. */
export const useIsAskAIDocked = () => {
  const isPinned = useIsPinned();
  return useIsAskAIOpen() && isPinned;
};

export const setPinned = (isPinned: boolean) => {
  ConfigService.setReaderConfig("isDockedRight", isPinned ? "yes" : "no");
  useAppStore.getState().handleDockedRight(isPinned);
};
