import { useId, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import SwitchRow from "../../../components/readerSettings/switchRow";
import { getDefaultAIRequestParams } from "../../../utils/request/common";
import { SmallButton } from "../parts";
import {
  EMPTY_CONFIG,
  findProvider,
  needsKey,
  PROVIDERS,
  type Model,
  type ModelConfig,
} from "./models";
import { fetchModelIds, testModel } from "./requests";

const Field = ({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) => (
  <div className="ui-field">
    <label htmlFor={id}>{label}</label>
    {children}
  </div>
);

const TEXT_FIELDS: {
  name: "endpoint" | "modelName" | "modelId";
  id: string;
  label: string;
  placeholder: string;
}[] = [
  {
    name: "endpoint",
    id: "ai-endpoint-box",
    label: "Endpoint",
    placeholder: "https://api.example.com/v1",
  },
  {
    name: "modelName",
    id: "ai-model-name-box",
    label: "Model name",
    placeholder: "Display name of the model",
  },
  {
    name: "modelId",
    id: "ai-model-id-box",
    label: "Model ID",
    placeholder: "e.g. gpt-4o, claude-sonnet-4-20250514",
  },
];

/** Without blanks at the ends of what was typed. */
const trimmed = (config: ModelConfig): ModelConfig => ({
  ...config,
  endpoint: config.endpoint.trim(),
  modelName: config.modelName.trim(),
  modelId: config.modelId.trim(),
  apiKey: config.apiKey.trim(),
});

interface Props {
  /** None for a new one. */
  model?: Model;
  onSave: (config: ModelConfig) => void;
  onCancel: () => void;
}

const ModelForm = ({ model, onSave, onCancel }: Props) => {
  const { t } = useTranslation();
  const id = useId();
  const [config, setConfig] = useState(model?.config ?? EMPTY_CONFIG);
  const [found, setFound] = useState<string[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const change = (changes: Partial<ModelConfig>) =>
    setConfig((old) => ({ ...old, ...changes }));

  const provider = findProvider(config.providerId);
  const isOwn = config.providerId === "custom";
  const hasDetails = !!model || isOwn || !!config.modelId;
  // Colons are part of addresses and answers.
  const say = (key: string) => String(t(key, { nsSeparator: false }));

  const chooseProvider = (providerId: string) => {
    const next = findProvider(providerId);
    setFound([]);
    change({
      providerId,
      providerName: next?.name ?? "",
      endpoint: next?.defaultEndpoint ?? "",
      modelName: "",
      modelId: "",
      ...(config.isCustomAIRequestParams && {
        customAIRequestParams: getDefaultAIRequestParams(providerId),
      }),
    });
  };

  const fetchModels = async () => {
    const { apiKey } = trimmed(config);
    if (!provider) return;
    if (!apiKey && needsKey(provider.id)) {
      toast.error(t("Please enter API Key first"));
      return;
    }
    setIsFetching(true);
    try {
      const ids = await fetchModelIds(provider, apiKey);
      setFound(ids);
      if (ids.length) toast.success(`${t("Fetched models")}: ${ids.length}`);
      else {
        toast.error(t("No models found"));
        toast.error(
          t("You can add models manually by selecting the custom model")
        );
      }
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      toast.error(`${t("Failed to fetch model list")}: ${why}`);
    } finally {
      setIsFetching(false);
    }
  };

  /** What was filled in, or nothing after saying what is wrong with it. */
  const read = (): ModelConfig | null => {
    const filled = trimmed(config);
    const { endpoint, modelName, modelId, apiKey } = filled;
    let problem = "";
    if (
      !endpoint ||
      !modelName ||
      !modelId ||
      (!apiKey && needsKey(filled.providerId))
    )
      problem = "Please fill in all required fields";
    else if (filled.isCustomAIRequestParams && filled.customAIRequestParams)
      try {
        const params = JSON.parse(filled.customAIRequestParams);
        if (!params || typeof params !== "object" || Array.isArray(params))
          problem = "Request parameters must be a JSON object";
      } catch {
        problem = "Invalid JSON format";
      }
    if (!problem) return filled;
    toast.error(t(problem));
    return null;
  };

  const test = async () => {
    const filled = read();
    if (!filled) return;
    setIsTesting(true);
    try {
      toast.success(`${t("Test successful")}: ${await testModel(filled)}`);
    } catch (error) {
      const why = error instanceof Error ? error.message : String(error);
      toast.error(`${t("Test failed")}: ${why}`);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="setting-form">
      <Field id={`${id}-provider`} label={t("Provider")}>
        <select
          id={`${id}-provider`}
          className="setting-select"
          value={config.providerId}
          onChange={(event) => chooseProvider(event.target.value)}
        >
          <option value="">{t("Please select")}</option>
          {PROVIDERS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.id === "custom" ? t(item.name) : item.name}
            </option>
          ))}
        </select>
      </Field>
      {(provider || model) && (
        <Field id="ai-api-key-box" label={t("API Key")}>
          <input
            id="ai-api-key-box"
            type="password"
            autoComplete="off"
            placeholder={t("Enter your API Key")}
            value={config.apiKey}
            onChange={(event) => change({ apiKey: event.target.value })}
          />
        </Field>
      )}
      {provider?.modelsEndpoint && !isOwn && (
        <div>
          <SmallButton disabled={isFetching} onClick={fetchModels}>
            {isFetching ? t("Loading...") : t("Fetch models")}
          </SmallButton>
        </div>
      )}
      {found.length > 0 && (
        <Field id={`${id}-model`} label={t("Select model")}>
          <select
            id={`${id}-model`}
            className="setting-select"
            value={found.includes(config.modelId) ? config.modelId : ""}
            onChange={(event) =>
              change({
                modelId: event.target.value,
                modelName: event.target.value,
              })
            }
          >
            <option value="">{t("Please select a model")}</option>
            {found.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {hasDetails && (
        <>
          {TEXT_FIELDS.map((field) => (
            <Field key={field.id} id={field.id} label={t(field.label)}>
              <input
                id={field.id}
                type="text"
                spellCheck={false}
                placeholder={say(field.placeholder)}
                value={config[field.name]}
                onChange={(event) =>
                  change({ [field.name]: event.target.value })
                }
              />
            </Field>
          ))}
          <SwitchRow
            variant="setting"
            title={t("Custom AI request parameters")}
            isEnabled={config.isCustomAIRequestParams}
            onClick={() =>
              change(
                config.isCustomAIRequestParams
                  ? { isCustomAIRequestParams: false }
                  : {
                      isCustomAIRequestParams: true,
                      customAIRequestParams:
                        config.customAIRequestParams ||
                        getDefaultAIRequestParams(config.providerId),
                    }
              )
            }
          />
          {config.isCustomAIRequestParams && (
            <div className="ui-field">
              <textarea
                aria-label={t("Custom AI request parameters")}
                placeholder={t(
                  "Enter custom request parameters in JSON format"
                )}
                rows={5}
                spellCheck={false}
                value={config.customAIRequestParams}
                onChange={(event) =>
                  change({ customAIRequestParams: event.target.value })
                }
              />
              <span>
                {t(
                  "When enabled, this model uses these parameters instead of the built-in ones used to disable thinking"
                )}
              </span>
            </div>
          )}
        </>
      )}
      <div className="setting-buttons">
        <SmallButton disabled={isTesting} onClick={test}>
          {isTesting ? t("Testing...") : t("Test")}
        </SmallButton>
        <SmallButton onClick={onCancel}>{t("Cancel")}</SmallButton>
        <SmallButton
          isMain
          onClick={() => {
            const filled = read();
            if (filled) onSave(filled);
          }}
        >
          {model ? t("Save") : t("Add")}
        </SmallButton>
      </div>
    </div>
  );
};

export default ModelForm;
