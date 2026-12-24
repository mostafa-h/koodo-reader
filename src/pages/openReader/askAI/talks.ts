/**
 * What was said to the AI: one talk for each tab and book. An answer that is
 * on its way belongs to its talk, not to the window it was asked in, so it is
 * stored even when Ask AI or the book was closed meanwhile.
 */
import toast from "react-hot-toast";
import { create } from "zustand";
import i18n from "../../../i18n";
import { useAppStore } from "../../../store/useAppStore";
import { AppConfig, ConfigService } from "../../../utils/core";
import { chatStream } from "../../../utils/request/common";

/** About the open chapter, or about anything. */
export type Tab = "ask" | "chat";
export interface Message {
  role: "user" | "assistant";
  content: string;
}
interface Talk {
  messages: Message[];
  /** The answer so far, while one is coming. */
  coming: string | null;
}

const NOTHING: Talk = { messages: [], coming: null };

const STORED_AS: Record<Tab, string> = {
  ask: "aiAskHistory",
  chat: "aiChatHistory",
};
const KEPT = 50;

const useTalks = create<Record<string, Talk>>(() => ({}));
const idOf = (tab: Tab, bookKey: string) => `${tab}-${bookKey}`;
/** The question each talk waits for; another one here means it was dropped. */
const waiting = new Map<string, symbol>();

export const readMessages = (tab: Tab, bookKey: string): Message[] => {
  const stored = ConfigService.getObjectConfig(bookKey, STORED_AS[tab], []);
  return Array.isArray(stored) ? stored : [];
};

const change = (id: string, patch: Partial<Talk>) =>
  useTalks.setState((all) => ({
    [id]: { ...(all[id] ?? NOTHING), ...patch },
  }));

const store = (tab: Tab, bookKey: string, messages: Message[]) => {
  const kept = messages.slice(-KEPT);
  ConfigService.setObjectConfig(bookKey, kept, STORED_AS[tab]);
  change(idOf(tab, bookKey), { messages: kept });
};

/** Reads what is stored: another device or window can have added to it. */
export const loadTalk = (tab: Tab, bookKey: string) =>
  change(idOf(tab, bookKey), { messages: readMessages(tab, bookKey) });

export const useTalk = (tab: Tab, bookKey: string): Talk =>
  useTalks((all) => all[idOf(tab, bookKey)]) ?? NOTHING;

export const clearTalk = (tab: Tab, bookKey: string) => {
  const id = idOf(tab, bookKey);
  waiting.delete(id);
  store(tab, bookKey, []);
  change(id, { coming: null });
};

const makePrompt = (question: string, chapter: string): string => {
  const template =
    ConfigService.getReaderConfig("aiAssistancePrompt") ||
    AppConfig.DefaultPrompts.aiAssistance;
  // Not `replace`, which gives "$&" in a chapter a meaning.
  const prompt = template.split("{text}").join(chapter);
  return `${prompt}\n\nUser question: ${question}`;
};

interface Question {
  tab: Tab;
  bookKey: string;
  text: string;
  chapterText: () => Promise<string>;
}

const answer = async (
  { tab, text, chapterText }: Question,
  earlier: Message[],
  onText: (soFar: string) => void
): Promise<string> => {
  const config = useAppStore.getState().manager.assistants?.[0]?.config;
  if (!config) throw new Error(i18n.t("Please select a model"));
  const prompt = makePrompt(text, tab === "ask" ? await chapterText() : "");
  let soFar = "";
  await chatStream(
    config.endpoint,
    config.providerId,
    config.apiKey,
    config.modelId,
    prompt,
    earlier.map(({ role, content }) => ({ role, content })),
    ({ text: piece }) => {
      soFar += piece;
      onText(soFar);
    },
    config
  );
  if (!soFar.trim()) throw new Error("");
  return soFar;
};

/** False when it isn't sent: it is blank, or another answer is on its way. */
export const sendQuestion = (question: Question): boolean => {
  const { tab, bookKey, text } = question;
  const id = idOf(tab, bookKey);
  if (!text.trim() || waiting.has(id)) return false;
  const turn = Symbol(id);
  const isWanted = () => waiting.get(id) === turn;
  waiting.set(id, turn);

  const earlier = readMessages(tab, bookKey);
  store(tab, bookKey, [...earlier, { role: "user", content: text }]);
  change(id, { coming: "" });
  answer(question, earlier, (coming) => isWanted() && change(id, { coming }))
    .then((content) => {
      if (isWanted())
        store(tab, bookKey, [
          ...readMessages(tab, bookKey),
          { role: "assistant", content },
        ]);
    })
    .catch((error) => {
      if (!isWanted()) return;
      const reason =
        (error instanceof Error && error.message) || i18n.t("Connection failed");
      console.error("Ask AI failed", reason);
      toast.error(
        [i18n.t("Error happened"), reason].filter(Boolean).join(": "),
        { id: "ask-ai" }
      );
    })
    .finally(() => {
      if (!isWanted()) return;
      waiting.delete(id);
      change(id, { coming: null });
    });
  return true;
};
