import type { ChatMessage } from "../../services/slmClient.js";
import { resolveLanguageName } from "../translate/exposeLabelTranslation.js";

// 기기 JSON에서 이름 생성에 필요한 필드만 추린 요약.
// 전체 기기 JSON은 SLM에게 너무 길고 잡음이 많으므로 이 형태로 줄여 보낸다.
export interface DeviceSummary {
  vendor?: string;
  model?: string;
  description?: string;
  endpoints?: string[];
  primaryFeatures?: string[];
}

// 소형 모델이 지시문만으로는 출력 형식을 자주 어기므로,
// 모범 응답을 few-shot(user→assistant) 예시로 함께 보내 형식을 고정한다.
const EXAMPLE_SUMMARY: DeviceSummary = {
  vendor: "IKEA",
  model: "LED1836G9",
  description: "TRADFRI LED bulb E26/E27 806 lumen, dimmable, warm white",
  primaryFeatures: ["State", "Brightness"],
};

const EXAMPLE_OUTPUTS: Record<string, string> = {
  Korean: "이케아 스마트 전구",
  English: "IKEA Smart Bulb",
  Japanese: "イケア スマート電球",
  Chinese: "宜家智能灯泡",
};

// 기기 요약을 받아 대상 언어의 사용자 친화적인 기기 이름을 생성하기 위한 프롬프트.
// SLM은 {"name": "..."} 형태의 JSON 객체만 반환해야 한다.
export function buildDeviceNameGenerationPrompt(
  summary: DeviceSummary,
  targetLanguage: string,
): ChatMessage[] {
  const language = resolveLanguageName(targetLanguage);
  const exampleName = EXAMPLE_OUTPUTS[language] ?? EXAMPLE_OUTPUTS["English"]!;
  return [
    {
      role: "system",
      content: [
        `You name smart home devices in ${language}.`,
        "The user sends a JSON summary of a device: vendor, model,",
        "manufacturer description, endpoint names, and its primary features.",
        "Generate ONE short, friendly display name for the device,",
        "as it would appear in a smart home app device list.",
        "Describe what the device is (e.g. wall switch, bulb, motion sensor),",
        "not its technical model code. Include the vendor brand if well known.",
        "If the device has multiple endpoints or gangs, reflect that",
        "(e.g. a 2-gang switch). Keep the name under 30 characters.",
        `Reply with ONLY a JSON object: {"name": "..."}.`,
        `WRONG: ${JSON.stringify(exampleName)}`,
        `CORRECT: ${JSON.stringify({ name: exampleName })}`,
        "Do not add explanations, markdown, or code fences.",
      ].join(" "),
    },
    { role: "user", content: JSON.stringify(EXAMPLE_SUMMARY) },
    { role: "assistant", content: JSON.stringify({ name: exampleName }) },
    { role: "user", content: JSON.stringify(summary) },
  ];
}
