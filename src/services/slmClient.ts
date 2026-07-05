import { config } from "../config.js";
import { logger } from "../logger.js";
import { HttpError } from "../middlewares/error.js";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ChatCompletionResponse {
  choices?: { message?: { content?: string }; finish_reason?: string }[];
}

export async function chatComplete(
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number; enableThinking?: boolean } = {},
): Promise<string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.slmBearerToken) {
    headers.Authorization = `Bearer ${config.slmBearerToken}`;
  }

  const start = Date.now();
  let response: Response;
  try {
    response = await fetch(`${config.slmServerUrl}/v1/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        messages,
        temperature: options.temperature ?? 0,
        max_tokens: options.maxTokens ?? 1024,
        // SLM이 reasoning 모델이라 기본으로는 사고 토큰을 길게 생성해 응답이
        // 10초 이상 걸린다. 이 서비스의 출력은 모두 짧은 구조화 응답이라
        // reasoning 없이도 품질 차이가 없으므로 기본으로 끈다.
        // (llama.cpp 서버의 chat template에 enable_thinking 변수가 있어야 동작)
        chat_template_kwargs: { enable_thinking: options.enableThinking ?? false },
      }),
    });
  } catch (err) {
    logger.error(
      {
        durationMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      },
      "slm request failed",
    );
    throw new HttpError(502, "Failed to reach SLM server");
  }

  logger.info(
    {
      status: response.status,
      durationMs: Date.now() - start,
      messageCount: messages.length,
    },
    "slm request completed",
  );

  if (!response.ok) {
    const body = await response.text();
    throw new HttpError(502, `SLM server error (${response.status}): ${body.slice(0, 200)}`);
  }

  const data = (await response.json()) as ChatCompletionResponse;
  const choice = data.choices?.[0];
  const content = choice?.message?.content;
  if (!content) {
    // reasoning 모델은 사고 토큰이 max_tokens를 다 쓰면 content가 빈 채로
    // finish_reason=length가 온다. 원인 구분을 위해 finish_reason을 함께 알린다.
    const reason = choice?.finish_reason;
    throw new HttpError(
      502,
      reason === "length"
        ? "SLM ran out of tokens before producing an answer (finish_reason=length); increase maxTokens"
        : `SLM server returned an empty response (finish_reason=${reason ?? "unknown"})`,
    );
  }
  return content;
}
