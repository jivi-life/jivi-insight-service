import { HttpError } from "../middlewares/error.js";
import { buildTranslationSeedMessages } from "../prompts/translate/deviceObjectTranslation.js";
import { chatComplete } from "./slmClient.js";

export type TranslatableItem = Record<string, unknown>;

// 입력 객체 배열을 순서대로 하나씩(매 턴 1개) 번역한다.
// - 각 객체의 string value만 번역하고 key·순서·객체 개수는 그대로 보존한다.
// - 이전 턴의 (입력→번역) 쌍을 대화 이력으로 누적해, 같은 기기 안에서 용어 일관성을 높인다.
export async function translateDeviceInfoItems(
  items: TranslatableItem[],
  targetLanguage: string,
): Promise<TranslatableItem[]> {
  const messages = buildTranslationSeedMessages(targetLanguage);
  const result: TranslatableItem[] = [];

  for (const [i, item] of items.entries()) {
    // 객체가 아니거나 번역할 string value가 없으면 원본을 그대로 통과시킨다.
    if (!isPlainObject(item)) {
      result.push(item);
      continue;
    }
    const stringKeys = Object.keys(item).filter((k) => typeof item[k] === "string");
    if (stringKeys.length === 0) {
      result.push({ ...item });
      continue;
    }

    // 번역 대상(string value)만 담은 객체를 이번 턴 입력으로 보낸다.
    const input: Record<string, string> = {};
    for (const k of stringKeys) input[k] = item[k] as string;

    messages.push({ role: "user", content: JSON.stringify(input) });
    const content = await chatComplete(messages, { temperature: 0 });
    const translated = parseObject(content, i);

    // 원본 key/값을 그대로 복사하되 string value만 번역값으로 치환한다.
    // 모델 응답에 해당 key가 없거나 string이 아니면 원문을 유지(데이터 유실 방지).
    const out: TranslatableItem = { ...item };
    const cleaned: Record<string, string> = {};
    for (const k of stringKeys) {
      const v = translated[k];
      const value = typeof v === "string" ? v : (item[k] as string);
      out[k] = value;
      cleaned[k] = value;
    }
    result.push(out);

    // 정제된 번역 결과를 이력에 남겨 다음 턴 컨텍스트로 누적한다.
    messages.push({ role: "assistant", content: JSON.stringify(cleaned) });
  }

  return result;
}

function isPlainObject(value: unknown): value is TranslatableItem {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseObject(content: string, index: number): Record<string, unknown> {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new HttpError(
      502,
      `SLM response for item ${index} is not a JSON object: ${content.slice(0, 200)}`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content.slice(start, end + 1));
  } catch {
    throw new HttpError(
      502,
      `Failed to parse SLM response for item ${index}: ${content.slice(0, 200)}`,
    );
  }

  if (!isPlainObject(parsed)) {
    throw new HttpError(502, `SLM response for item ${index} is not a JSON object`);
  }
  return parsed;
}
