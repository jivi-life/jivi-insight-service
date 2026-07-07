import type { ChatMessage } from "../../services/slmClient.js";
import { resolveLanguageName } from "../translate/deviceObjectTranslation.js";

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
  vendor: "Jivi",
  model: "JV-EXAMPLE-01",
  description: "Sample smart device, single-function, dimmable output",
  primaryFeatures: ["State", "Brightness"],
};

const EXAMPLE_OUTPUTS: Record<string, string> = {
  Korean: "Jivi 스마트 기기",
  English: "Jivi Smart Device",
  Japanese: "Jivi スマートデバイス",
  Chinese: "Jivi 智能设备",
};

// endpoints가 있는 기기(예: 2구 스위치)용 few-shot 예시.
// endpoint 개수·순서를 그대로 유지한 이름 배열을 함께 반환하는 형식을 고정한다.
const EXAMPLE_ENDPOINT_SUMMARY: DeviceSummary = {
  vendor: "Jivi",
  model: "JV-EXAMPLE-02",
  description: "Sample multi-endpoint device with two independent channels",
  endpoints: ["channel_1", "channel_2"],
  primaryFeatures: ["State (channel_1)", "State (channel_2)"],
};

const EXAMPLE_ENDPOINT_OUTPUTS: Record<string, { name: string; endpoints: string[] }> = {
  Korean: { name: "Jivi 스마트 기기 (2채널)", endpoints: ["채널 1", "채널 2"] },
  English: { name: "Jivi Smart Device (2-channel)", endpoints: ["Channel 1", "Channel 2"] },
  Japanese: { name: "Jivi スマートデバイス (2チャンネル)", endpoints: ["チャンネル1", "チャンネル2"] },
  Chinese: { name: "Jivi 智能设备 (双通道)", endpoints: ["通道 1", "通道 2"] },
};

// 기기 요약을 받아 대상 언어의 사용자 친화적인 기기 이름을 생성하기 위한 프롬프트.
// SLM은 {"name": "..."} 형태의 JSON 객체만 반환해야 한다.
export function buildDeviceNameGenerationPrompt(
  summary: DeviceSummary,
  targetLanguage: string,
): ChatMessage[] {
  const language = resolveLanguageName(targetLanguage);
  const exampleName = EXAMPLE_OUTPUTS[language] ?? EXAMPLE_OUTPUTS["English"]!;
  const exampleEndpoint =
    EXAMPLE_ENDPOINT_OUTPUTS[language] ?? EXAMPLE_ENDPOINT_OUTPUTS["English"]!;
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
        "If the summary has an 'endpoints' array, ALSO name each endpoint",
        "(e.g. the individual buttons/gangs). Return an 'endpoints' array of",
        "names with the SAME length and SAME order as the input endpoints,",
        "each a short friendly label for that endpoint.",
        `Reply with ONLY a JSON object: {"name": "..."} when there are no endpoints,`,
        `or {"name": "...", "endpoints": ["...", "..."]} when endpoints are given.`,
        `WRONG: ${JSON.stringify(exampleName)}`,
        `CORRECT: ${JSON.stringify({ name: exampleName })}`,
        "Do not add explanations, markdown, or code fences.",
      ].join(" "),
    },
    { role: "user", content: JSON.stringify(EXAMPLE_SUMMARY) },
    { role: "assistant", content: JSON.stringify({ name: exampleName }) },
    { role: "user", content: JSON.stringify(EXAMPLE_ENDPOINT_SUMMARY) },
    { role: "assistant", content: JSON.stringify(exampleEndpoint) },
    { role: "user", content: JSON.stringify(summary) },
  ];
}
