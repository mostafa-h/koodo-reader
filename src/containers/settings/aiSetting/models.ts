/** The AI models the user added, as they are stored. */
import { AppConfig, ConfigService } from "../../../utils/core";

const MODELS = "aiModelConfig";

export interface ModelConfig {
  endpoint: string;
  modelName: string;
  modelId: string;
  apiKey: string;
  providerId: string;
  providerName: string;
  isCustomAIRequestParams: boolean;
  customAIRequestParams: string;
}

export interface Model {
  key: string;
  displayName: string;
  config: ModelConfig;
}

export interface Provider {
  id: string;
  name: string;
  defaultEndpoint: string;
  modelsEndpoint: string;
  authType?: string;
}

export const PROVIDERS: Provider[] = AppConfig.AiProviderList;
export const findProvider = (id: string) =>
  PROVIDERS.find((provider) => provider.id === id);

/** They run on the user's own machine and need no key. */
export const needsKey = (providerId: string) =>
  !["ollama", "lmstudio", "vllm"].includes(providerId);

export const EMPTY_CONFIG: ModelConfig = {
  endpoint: "",
  modelName: "",
  modelId: "",
  apiKey: "",
  providerId: "",
  providerName: "",
  isCustomAIRequestParams: false,
  customAIRequestParams: "",
};

/** Old entries hold their config as text. */
const readConfig = (config: unknown): ModelConfig => {
  let value = config;
  if (typeof config === "string")
    try {
      value = JSON.parse(config);
    } catch {
      value = {};
    }
  return { ...EMPTY_CONFIG, ...(value as object) };
};

export const readModels = (): Model[] =>
  Object.entries(ConfigService.getAllObjectConfig(MODELS)).map(
    ([key, model]) => {
      const config = readConfig(model?.config);
      return {
        key,
        displayName: model?.displayName || config.modelName,
        config,
      };
    }
  );

export const saveModel = (model: Model) =>
  ConfigService.setObjectConfig(model.key, model, MODELS);

export const deleteModel = (key: string) =>
  ConfigService.deleteObjectConfig(key, MODELS);
