/** Requests to AI services that speak like OpenAI's. */
import { SSE } from "sse.js";
import { CommonTool } from "../core";
import { skipThinking } from "./thinking";

export const aiRequest = async (
  url: string,
  method: "GET" | "POST",
  headers: Record<string, string>,
  body?: string
) => {
  const answer = await fetch(url, {
    method,
    headers,
    ...(method === "POST" && { body }),
  });
  const { ok, status, statusText } = answer;
  return { ok, status, statusText, body: await answer.text() };
};

type Params = Record<string, unknown>;

export interface ParamSettings {
  isCustomAIRequestParams?: boolean;
  customAIRequestParams?: string;
}

/** What a provider needs to answer without thinking first, as text to edit. */
export const getDefaultAIRequestParams = (providerId?: string): string => {
  const params = CommonTool.getDisableThinkingParams(providerId);
  return Object.keys(params).length ? JSON.stringify(params, null, 2) : "";
};

const parse = (text: string): any => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** What is sent besides the messages. */
export const getAIRequestParams = (
  providerId?: string,
  { isCustomAIRequestParams, customAIRequestParams }: ParamSettings = {}
): Params => {
  if (!isCustomAIRequestParams)
    return CommonTool.getDisableThinkingParams(providerId);
  const typed = parse(customAIRequestParams || "");
  return typed && typeof typed === "object" && !Array.isArray(typed)
    ? typed
    : {};
};

/** What a service says about an error; web pages say nothing. */
const readMessage = (answer: any): string => {
  const message = answer?.error?.message ?? answer?.message ?? answer?.error;
  return typeof message === "string" ? message : "";
};

const toError = (message: string, status?: number) =>
  new Error([status, message].filter(Boolean).join(" ").slice(0, 200));

export interface ChatMessage {
  role: string;
  content: string;
}

/** How many messages are sent, the question included. */
const SENT = 5;

/**
 * Asks a model and gives the pieces of its answer as they come. Fails with
 * what the service says, or an empty message when nothing is known.
 */
export const chatStream = (
  url: string,
  providerId: string,
  apiKey: string,
  model: string,
  prompt: string,
  chat: ChatMessage[],
  onMessage: (message: { text: string }) => void,
  params?: ParamSettings
): Promise<{ done: true }> =>
  new Promise((resolve, reject) => {
    const source = new SSE(`${url.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      start: false,
      headers: {
        "Content-Type": "application/json",
        ...(apiKey && { Authorization: `Bearer ${apiKey}` }),
      },
      payload: JSON.stringify({
        ...getAIRequestParams(providerId, params),
        model,
        messages: [...chat, { role: "user", content: prompt }].slice(-SENT),
        stream: true,
      }),
    });
    const thinking = skipThinking();
    const show = (text: string) => text && onMessage({ text });
    let isOver = false;
    let hasPieces = false;

    const finish = (error?: Error) => {
      if (isOver) return;
      isOver = true;
      if (error) reject(error);
      else {
        show(thinking.end());
        resolve({ done: true });
      }
      source.close();
    };

    source.addEventListener("message", ({ data }: any) => {
      if (isOver || !data) return;
      if (data.trim() === "[DONE]") return finish();
      const piece = parse(data);
      if (!piece) return;
      hasPieces = true;
      if (piece.error) return finish(toError(readMessage(piece)));
      const choice = piece.choices?.[0];
      const text = choice?.delta?.content;
      if (typeof text === "string") show(thinking.push(text));
      if (choice?.finish_reason) finish();
    });

    source.stream();
    // The library forgets it when the connection closes.
    const request: XMLHttpRequest = (source as any).xhr;
    const failWithAnswer = () =>
      finish(toError(readMessage(parse(request.responseText)), request.status));

    source.addEventListener("error", ({ data, responseCode }: any) => {
      // An event of the stream that is called "error".
      if (responseCode === undefined)
        finish(toError(readMessage(parse(data || ""))));
      // Otherwise the rest of the answer comes first; see below.
      else if (request.readyState === XMLHttpRequest.DONE) failWithAnswer();
    });
    source.addEventListener("readystatechange", ({ readyState }: any) => {
      if (
        readyState !== SSE.CLOSED ||
        request.readyState !== XMLHttpRequest.DONE
      )
        return;
      if (request.status < 200 || request.status >= 300) {
        failWithAnswer();
        return;
      }
      // Some services answer with an error and say that all is well.
      const answer = hasPieces ? undefined : parse(request.responseText);
      finish(answer?.error ? toError(readMessage(answer)) : undefined);
    });
  });
