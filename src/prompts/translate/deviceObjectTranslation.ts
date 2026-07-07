import type { ChatMessage } from "../../services/slmClient.js";

const LANGUAGE_NAMES: Record<string, string> = {
  ko: "Korean",
  en: "English",
  ja: "Japanese",
  zh: "Chinese",
};

export function resolveLanguageName(targetLanguage: string): string {
  return LANGUAGE_NAMES[targetLanguage] ?? targetLanguage;
}

// 번역은 객체를 하나씩(매 턴 1개) 처리하며, 이전 턴의 (입력→번역) 쌍이 대화 이력으로 누적된다.
// 아래 few-shot은 그 형식(입력 JSON 객체 → 같은 key의 번역된 JSON 객체)을 고정하기 위한 예시다.
// 특정 기기 종류에 치우치지 않도록 스마트홈 전반(전원/센서/접점)의 범용 설정을 예시로 사용한다.
const EXAMPLE_TURNS: { input: Record<string, string>; output: Record<string, Record<string, string>> }[] =
  [
    {
      input: { label: "State", description: "On/off state of the device" },
      output: {
        Korean: { label: "상태", description: "기기의 켜짐/꺼짐 상태" },
        English: { label: "State", description: "On/off state of the device" },
        Japanese: { label: "状態", description: "デバイスのオン/オフ状態" },
        Chinese: { label: "状态", description: "设备的开/关状态" },
      },
    },
    {
      input: { label: "Battery", description: "Remaining battery percentage" },
      output: {
        Korean: { label: "배터리", description: "남은 배터리 백분율" },
        English: { label: "Battery", description: "Remaining battery percentage" },
        Japanese: { label: "バッテリー", description: "残りのバッテリー残量（%）" },
        Chinese: { label: "电池", description: "剩余电量百分比" },
      },
    },
  ];

// 단일 JSON 객체의 string value만 번역하기 위한 시스템 프롬프트 + few-shot 시드 메시지.
// 이후 서비스가 실제 입력 객체를 user 메시지로 이어 붙이고, 각 응답을 assistant 이력으로 누적한다.
export function buildTranslationSeedMessages(targetLanguage: string): ChatMessage[] {
  const language = resolveLanguageName(targetLanguage);
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: [
        `You translate the string values of a smart home device setting JSON object into ${language}.`,
        "Each user message is exactly one JSON object.",
        "Keep every key exactly as given and translate ONLY the string values.",
        "Keep technical terms, units, and values intact and untranslated",
        "(e.g. mireds, Kelvin, CIE 1931, x/y, default true).",
        "Reply with ONLY the JSON object — the same keys, with translated string values —",
        "no extra keys, no markdown, no code fences, no explanations.",
        "Keep 'label' translations short, as they are shown in a device settings UI.",
        "Earlier messages are previous items from the same device;",
        "keep terminology consistent with those translations.",
      ].join(" "),
    },
  ];
  for (const turn of EXAMPLE_TURNS) {
    const output = turn.output[language] ?? turn.output["English"]!;
    messages.push({ role: "user", content: JSON.stringify(turn.input) });
    messages.push({ role: "assistant", content: JSON.stringify(output) });
  }
  return messages;
}
