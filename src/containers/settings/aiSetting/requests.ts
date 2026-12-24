/** What the form for AI models asks a provider. */
import { aiRequest } from "../../../utils/request/common";
import type { ModelConfig, Provider } from "./models";

const parse = (text: string): any => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const toHeaders = (apiKey: string, authType?: string) => ({
  "Content-Type": "application/json",
  ...(authType === "x-api-key"
    ? { "x-api-key": apiKey, "anthropic-version": "2023-06-01" }
    : apiKey && { Authorization: `Bearer ${apiKey}` }),
});

/** The ids of a provider's models, sorted. Fails with what went wrong. */
export const fetchModelIds = async (
  provider: Provider,
  apiKey: string
): Promise<string[]> => {
  const answer = await aiRequest(
    provider.modelsEndpoint,
    "GET",
    toHeaders(apiKey, provider.authType)
  );
  if (!answer.ok)
    throw new Error(`HTTP ${answer.status} ${answer.statusText}`.trim());
  const body = parse(answer.body);
  const list = body?.data ?? body?.models ?? body?.results ?? body;
  if (!Array.isArray(list)) return [];
  const ids = list.map((model) => model?.id ?? model?.model ?? model?.name);
  return [...new Set<string>(ids.filter(Boolean).map(String))].sort((a, b) =>
    a.localeCompare(b)
  );
};

const QUESTION = "Hi, just testing. Reply with OK.";

/** The model's answer to a small question. Fails with what went wrong. */
export const testModel = async ({
  endpoint,
  apiKey,
  modelId,
}: ModelConfig): Promise<string> => {
  const answer = await aiRequest(
    `${endpoint.replace(/\/+$/, "")}/chat/completions`,
    "POST",
    toHeaders(apiKey),
    // Some models refuse anything more.
    JSON.stringify({
      model: modelId,
      messages: [{ role: "user", content: QUESTION }],
    })
  );
  if (!answer.ok)
    throw new Error(`HTTP ${answer.status}: ${answer.body.slice(0, 200)}`);
  return (
    parse(answer.body)?.choices?.[0]?.message?.content ||
    answer.body.slice(0, 100)
  );
};
