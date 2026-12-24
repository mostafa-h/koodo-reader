import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useAppStore } from "../../../store/useAppStore";
import { AppConfig, ConfigService } from "../../../utils/core";
import { vexTextareaAsync } from "../../../utils/ui/dialogs";
import {
  AddBar,
  Empty,
  Row,
  sayChanged,
  SectionTitle,
  SelectRow,
  SmallButton,
} from "../parts";
import { usePageForm } from "../parts/usePageForm";
import ModelForm from "./modelForm";
import {
  deleteModel,
  readModels,
  saveModel,
  type Model,
  type ModelConfig,
} from "./models";

const ASSIGNED = "aiAssistanceModel";
const PROMPT = "aiAssistancePrompt";

const editPrompt = async () => {
  const text =
    ConfigService.getReaderConfig(PROMPT) ||
    AppConfig.DefaultPrompts.aiAssistance;
  const answer = await vexTextareaAsync("Edit prompt", text);
  if (answer === false) return;
  ConfigService.setReaderConfig(PROMPT, answer);
  sayChanged();
};

const AiSetting = () => {
  const { t } = useTranslation();
  const handleFetchAssistants = useAppStore((s) => s.handleFetchAssistants);
  const [models, setModels] = useState(readModels);
  const [assigned, setAssigned] = useState<string>(
    ConfigService.getReaderConfig(ASSIGNED) || ""
  );
  const { form, topRef, open, close } = usePageForm<Model | undefined>();

  const assign = (key: string) => {
    setAssigned(key);
    ConfigService.setReaderConfig(ASSIGNED, key);
  };

  const save = (config: ModelConfig) => {
    const old = form?.value;
    saveModel({
      key: old?.key ?? String(Date.now()),
      displayName: config.modelName,
      config,
    });
    if (old) toast.success(t("Update successful"));
    else {
      toast.success(t("Addition successful"));
      toast(
        t(
          "Click Model assignment below the model list; complete the assignment before using the model"
        ),
        { duration: 5000 }
      );
    }
    setModels(readModels());
    handleFetchAssistants();
    close();
  };

  const remove = (key: string) => {
    deleteModel(key);
    if (assigned === key) assign("");
    if (form?.value?.key === key) close();
    setModels(readModels());
    handleFetchAssistants();
    toast.success(t("Deletion successful"));
  };

  return (
    <>
      <div ref={topRef}>
        {form && (
          <ModelForm
            key={form.count}
            model={form.value}
            onSave={save}
            onCancel={close}
          />
        )}
      </div>
      <SectionTitle>{t("Added AI models")}</SectionTitle>
      {!models.length && <Empty>{t("No AI models added yet")}</Empty>}
      {models.map((model) => (
        <Row
          key={model.key}
          title={model.displayName}
          note={`(${model.config.providerName})`}
        >
          <span className="setting-buttons">
            <SmallButton onClick={() => open(model)}>{t("Edit")}</SmallButton>
            <SmallButton onClick={() => remove(model.key)}>
              {t("Delete")}
            </SmallButton>
          </span>
        </Row>
      ))}
      <SectionTitle>{t("Model assignment")}</SectionTitle>
      <SelectRow
        title={t("AI assistance model")}
        value={models.some(({ key }) => key === assigned) ? assigned : ""}
        choices={[
          { value: "", label: t("Please select") },
          ...models.map(({ key, displayName }) => ({
            value: key,
            label: displayName,
          })),
        ]}
        onChange={(key) => {
          assign(key);
          handleFetchAssistants();
          sayChanged();
        }}
      >
        <SmallButton isSmall onClick={editPrompt}>
          {t("Edit prompt")}
        </SmallButton>
      </SelectRow>
      {!form && (
        <AddBar>
          <SmallButton onClick={() => open(undefined)}>
            {t("Add new model")}
          </SmallButton>
        </AddBar>
      )}
    </>
  );
};

export default AiSetting;
