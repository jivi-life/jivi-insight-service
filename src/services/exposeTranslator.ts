import { HttpError } from "../middlewares/error.js";
import {
  buildExposeLabelTranslationPrompt,
  type ExposeLabelItem,
} from "../prompts/translate/exposeLabelTranslation.js";
import { chatComplete } from "./slmClient.js";

export interface Expose {
  label?: string;
  property?: string;
  description?: string;
}

export async function translateExposeLabels(
  exposes: Expose[],
  targetLanguage: string,
): Promise<string[]> {
  const labels = exposes.map((e) => e.label ?? e.property ?? "");

  // label+description 조합으로 중복 제거한다. 같은 label이라도 description이 다르면
  // (예: 왼쪽/오른쪽 버튼의 "Operation mode") 서로 다른 번역이 나와야 하므로 별개 항목으로 보낸다.
  const itemsByKey = new Map<string, ExposeLabelItem>();
  exposes.forEach((expose, i) => {
    const label = labels[i]!;
    if (label === "") {
      return;
    }
    const key = itemKey(label, expose.description);
    if (itemsByKey.has(key)) {
      return;
    }
    itemsByKey.set(key, { label, description: expose.description });
  });
  const uniqueItems = [...itemsByKey.values()];
  if (uniqueItems.length === 0) {
    return labels;
  }

  const content = await chatComplete(
    buildExposeLabelTranslationPrompt(uniqueItems, targetLanguage),
    { temperature: 0 },
  );

  const translated = parseStringArray(content);
  if (translated.length !== uniqueItems.length) {
    throw new HttpError(
      502,
      `SLM returned ${translated.length} labels for ${uniqueItems.length} inputs`,
    );
  }

  const byKey = new Map(
    uniqueItems.map((item, i) => [itemKey(item.label, item.description), translated[i]!]),
  );
  return exposes.map((expose, i) => {
    const label = labels[i]!;
    return byKey.get(itemKey(label, expose.description)) ?? label;
  });
}

function itemKey(label: string, description?: string): string {
  return `${label}\u0000${description ?? ""}`;
}

function parseStringArray(content: string): string[] {
  const start = content.indexOf("[");
  const end = content.lastIndexOf("]");
  if (start === -1 || end <= start) {
    throw new HttpError(502, `SLM response is not a JSON array: ${content.slice(0, 200)}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content.slice(start, end + 1));
  } catch {
    throw new HttpError(502, `Failed to parse SLM response: ${content.slice(0, 200)}`);
  }

  if (!Array.isArray(parsed)) {
    throw new HttpError(502, "SLM response is not a JSON array");
  }

  return parsed.map((item) => {
    if (typeof item !== "string") {
      throw new HttpError(502, "SLM response is not an array of translated labels");
    }
    return item;
  });
}
