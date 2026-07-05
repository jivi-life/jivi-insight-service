import type { ChatMessage } from "../../services/slmClient.js";

const LANGUAGE_NAMES: Record<string, string> = {
  ko: "Korean",
  en: "English",
  ja: "Japanese",
  zh: "Chinese",
};

export interface ExposeLabelItem {
  label: string;
  description?: string;
}

export function resolveLanguageName(targetLanguage: string): string {
  return LANGUAGE_NAMES[targetLanguage] ?? targetLanguage;
}

// 소형 모델이 지시문만으로는 출력 형식을 자주 어기므로,
// 모범 응답을 few-shot(user→assistant) 예시로 함께 보내 형식을 고정한다.
// 같은 label이 description만 다르게 반복되는 케이스(다중 버튼 스위치 등)도
// 예시에 포함해, 구분 정보를 번역에 덧붙이는 동작을 함께 고정한다.
const EXAMPLE_ITEMS: ExposeLabelItem[] = [
  { label: "Action", description: "Triggered action on the device" },
  { label: "Operation mode", description: "Decoupled mode for left button" },
  { label: "Operation mode", description: "Decoupled mode for right button" },
  { label: "Brightness" },
];

const EXAMPLE_OUTPUTS: Record<string, string[]> = {
  Korean: ["동작", "작동 모드 (왼쪽 버튼)", "작동 모드 (오른쪽 버튼)", "밝기"],
  English: [
    "Action",
    "Operation mode (left button)",
    "Operation mode (right button)",
    "Brightness",
  ],
  Japanese: ["動作", "動作モード（左ボタン）", "動作モード（右ボタン）", "明るさ"],
  Chinese: ["动作", "操作模式（左键）", "操作模式（右键）", "亮度"],
};

// 기기 expose label 목록을 대상 언어로 번역하기 위한 프롬프트.
// 각 항목은 label과 (있다면) description을 함께 제공하며,
// description은 동일 label의 의미를 구분해 번역 정확도를 높이는 힌트로 쓴다.
// SLM은 입력과 같은 순서·길이의 JSON 문자열 배열(번역된 label)만 반환해야 한다.
export function buildExposeLabelTranslationPrompt(
  items: ExposeLabelItem[],
  targetLanguage: string,
): ChatMessage[] {
  const language = resolveLanguageName(targetLanguage);
  const exampleOutput = EXAMPLE_OUTPUTS[language] ?? EXAMPLE_OUTPUTS["English"]!;
  return [
    {
      role: "system",
      content: [
        `You translate smart home device setting labels into ${language}.`,
        "The user sends a JSON array of objects, each with a 'label' to translate",
        "and an optional 'description' that explains what the label means.",
        "Use the description to understand the label; do NOT translate the description itself.",
        "When the same label appears multiple times with different descriptions,",
        "append the distinguishing detail from each description (e.g. which button it controls)",
        "in parentheses, so the translated labels are not identical.",
        "Reply with ONLY a flat JSON array of plain strings — the translated labels —",
        "in the same order and with the same length as the input.",
        "Every element MUST be a bare string, never an object.",
        `WRONG: [{"label":${JSON.stringify(exampleOutput[0])}}]`,
        `CORRECT: ${JSON.stringify(exampleOutput)}`,
        "Do not echo the input structure, do not add keys,",
        "and do not add explanations, markdown, or code fences.",
        "Keep translations short, as they are shown in a device settings UI.",
      ].join(" "),
    },
    { role: "user", content: JSON.stringify(EXAMPLE_ITEMS) },
    { role: "assistant", content: JSON.stringify(exampleOutput) },
    { role: "user", content: JSON.stringify(items) },
  ];
}
