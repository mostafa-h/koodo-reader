/** Features that only work once a plugin for them is set up. */
import { useAppStore } from "../../store/useAppStore";

export type PluginFeature = "translation" | "dictionary" | "assistant";

/** Whether a plugin of this kind is set up (Settings → Plugins, AI service). */
export const useHasPlugin = (type: PluginFeature): boolean =>
  useAppStore((s) => !!s.manager.plugins?.some((p) => p.type === type));
