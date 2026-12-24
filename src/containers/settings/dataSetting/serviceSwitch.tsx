import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import SwitchRow from "../../../components/readerSettings/switchRow";
import { ConfigService } from "../../../utils/core";
import { vexOpenAsync } from "../../../utils/ui/dialogs";
import { Hint, sayChanged } from "../parts";
import type { Service } from "./services";

const ACCOUNTS = "thirdpartyToken";

/** Turning a service on asks for its account; turning it off keeps that. */
const ServiceSwitch = ({ service }: { service: Service }) => {
  const { t } = useTranslation();
  const { title, hint, setting, account, fields } = service;
  const [isOn, setIsOn] = useState(
    ConfigService.getReaderConfig(setting) === "yes"
  );
  // Addresses hold colons, which i18next would cut the key at.
  const say = (key: string) => String(t(key, { nsSeparator: false }));

  const store = (on: boolean) => {
    ConfigService.setReaderConfig(setting, on ? "yes" : "no");
    setIsOn(on);
    sayChanged();
  };

  const turnOn = async () => {
    const stored = ConfigService.getObjectConfig(account, ACCOUNTS, {});
    const answer = await vexOpenAsync(
      Object.fromEntries(
        fields.map(([name, , placeholder]) => [
          name,
          stored[name]
            ? { value: String(stored[name]) }
            : { placeholder: `[${say(placeholder)}]` },
        ])
      ),
      "",
      Object.fromEntries(fields.map(([name, label]) => [name, say(label)]))
    );
    if (!answer) return;
    if (fields.some(([name]) => !answer[name].trim())) {
      toast.error(t("Please fill in all fields"));
      return;
    }
    ConfigService.setObjectConfig(account, answer, ACCOUNTS);
    store(true);
  };

  return (
    <>
      <SwitchRow
        variant="setting"
        title={t(title)}
        isEnabled={isOn}
        onClick={() => (isOn ? store(false) : turnOn())}
      />
      <Hint>{hint && t(hint)}</Hint>
    </>
  );
};

export default ServiceSwitch;
