/**
 * The AI model that answers in Ask AI: the one picked in Settings, AI service.
 */
import { ConfigService } from "../core";
import DatabaseService from "../storage/databaseService";

export interface Assistant {
  key: string;
  displayName: string;
  config: Record<string, any>;
}

/** The stored choice of `aiService`; old settings and backups use this name. */
export const ASSISTANT_KEY = "custom-ai-assistant-plugin";

const MODELS = "aiModelConfig";

/** Older libraries and backups keep AI models in the "plugins" table. */
const moveOldModels = async () => {
  const records = await DatabaseService.getAllRecords("plugins");
  for (const { key, type, displayName, config } of records as any[]) {
    if (type !== "ai") continue;
    if (!ConfigService.getObjectConfig(key, MODELS, null)) {
      ConfigService.setObjectConfig(key, { key, displayName, config }, MODELS);
    }
    await DatabaseService.deleteRecord(key, "plugins");
  }
};

/** Old entries hold their settings as text. */
const readConfig = (config: unknown): Record<string, any> => {
  if (typeof config !== "string") return config || {};
  try {
    return JSON.parse(config) || {};
  } catch {
    return {};
  }
};

/** Empty when no model is picked. */
export const loadAssistants = async (): Promise<Assistant[]> => {
  await moveOldModels();
  const picked = ConfigService.getReaderConfig("aiAssistanceModel");
  const model = picked && ConfigService.getObjectConfig(picked, MODELS, null);
  if (!model?.key) return [];
  return [
    {
      key: ASSISTANT_KEY,
      displayName: "Custom AI Assistance",
      config: readConfig(model.config),
    },
  ];
};
