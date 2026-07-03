import { HttpError } from "../middlewares/error.js";
import { chatComplete } from "./slmClient.js";

export interface Expose {
  label?: string;
  property?: string;
  description?: string;
}

const LANGUAGE_NAMES: Record<string, string> = {
  ko: "Korean",
  en: "English",
  ja: "Japanese",
  zh: "Chinese",
};

export async function translateExposeLabels(
  exposes: Expose[],
  targetLanguage: string,
): Promise<string[]> {
  const labels = exposes.map((e) => e.label ?? e.property ?? "");
  const uniqueLabels = [...new Set(labels.filter((l) => l !== ""))];
  if (uniqueLabels.length === 0) {
    return labels;
  }

  const language = LANGUAGE_NAMES[targetLanguage] ?? targetLanguage;
  const content = await chatComplete(
    [
      {
        role: "system",
        content: [
          `You translate smart home device setting labels into ${language}.`,
          "The user sends a JSON array of English labels.",
          "Reply with ONLY a JSON array of the translated labels,",
          "in the same order and with the same length as the input.",
          "Keep translations short, as they are shown in a device settings UI.",
          "Do not add explanations, markdown, or code fences.",
        ].join(" "),
      },
      { role: "user", content: JSON.stringify(uniqueLabels) },
    ],
    { temperature: 0 },
  );

  const translated = parseStringArray(content);
  if (translated.length !== uniqueLabels.length) {
    throw new HttpError(
      502,
      `SLM returned ${translated.length} labels for ${uniqueLabels.length} inputs`,
    );
  }

  const byLabel = new Map(uniqueLabels.map((label, i) => [label, translated[i]!]));
  return labels.map((label) => byLabel.get(label) ?? label);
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

  if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) {
    throw new HttpError(502, "SLM response is not an array of strings");
  }
  return parsed;
}
