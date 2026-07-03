import { config } from "../config.js";
import { HttpError } from "../middlewares/error.js";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ChatCompletionResponse {
  choices?: { message?: { content?: string } }[];
}

export async function chatComplete(
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number } = {},
): Promise<string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.slmBearerToken) {
    headers.Authorization = `Bearer ${config.slmBearerToken}`;
  }

  const response = await fetch(`${config.slmServerUrl}/v1/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      messages,
      temperature: options.temperature ?? 0,
      max_tokens: options.maxTokens ?? 1024,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new HttpError(502, `SLM server error (${response.status}): ${body.slice(0, 200)}`);
  }

  const data = (await response.json()) as ChatCompletionResponse;
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new HttpError(502, "SLM server returned an empty response");
  }
  return content;
}
