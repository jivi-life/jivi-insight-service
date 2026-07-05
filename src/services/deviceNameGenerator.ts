import { HttpError } from "../middlewares/error.js";
import {
  buildDeviceNameGenerationPrompt,
  type DeviceSummary,
} from "../prompts/generate/deviceNameGeneration.js";
import { chatComplete } from "./slmClient.js";

export interface DeviceExpose {
  label?: string;
  property?: string;
  role?: string;
  endpoint?: string;
}

export interface Device {
  vendor?: string;
  model?: string;
  description?: string;
  endpoints?: { name?: string }[];
  exposes?: DeviceExpose[];
}

export async function generateDeviceName(
  device: Device,
  targetLanguage: string,
): Promise<string> {
  const summary = summarizeDevice(device);
  // maxTokens를 낮게 잡으면 안 된다: SLM이 reasoning 모델이라 사고 과정
  // (reasoning_content)이 토큰을 먼저 소비하고, 그 뒤에야 최종 content가 나온다.
  const content = await chatComplete(
    buildDeviceNameGenerationPrompt(summary, targetLanguage),
    { temperature: 0 },
  );
  return parseName(content);
}

// 기기 JSON에서 이름 생성에 유용한 신호만 추린다.
// primary role의 expose가 기기의 핵심 기능을 가장 잘 나타내므로 그 label만 보내고,
// linkquality 같은 diagnostic/config 항목은 잡음이라 제외한다.
function summarizeDevice(device: Device): DeviceSummary {
  const summary: DeviceSummary = {};
  if (typeof device.vendor === "string") summary.vendor = device.vendor;
  if (typeof device.model === "string") summary.model = device.model;
  if (typeof device.description === "string") summary.description = device.description;

  const endpoints = (device.endpoints ?? [])
    .map((e) => e?.name)
    .filter((name): name is string => typeof name === "string");
  if (endpoints.length > 0) {
    summary.endpoints = endpoints;
  }

  const features = (device.exposes ?? [])
    .filter((e) => e?.role === "primary")
    .map((e) => {
      const label = e.label ?? e.property ?? "";
      return e.endpoint ? `${label} (${e.endpoint})` : label;
    })
    .filter((label) => label !== "");
  if (features.length > 0) {
    summary.primaryFeatures = [...new Set(features)];
  }

  return summary;
}

function parseName(content: string): string {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new HttpError(502, `SLM response is not a JSON object: ${content.slice(0, 200)}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(content.slice(start, end + 1));
  } catch {
    throw new HttpError(502, `Failed to parse SLM response: ${content.slice(0, 200)}`);
  }

  const name =
    typeof parsed === "object" && parsed !== null && "name" in parsed
      ? (parsed as { name: unknown }).name
      : undefined;
  if (typeof name !== "string" || name.trim() === "") {
    throw new HttpError(502, "SLM response does not contain a device name");
  }
  return name.trim();
}
