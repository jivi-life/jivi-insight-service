import { logger } from "../logger.js";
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
  endpoints?: { endpointId?: string; name?: string }[];
  exposes?: DeviceExpose[];
}

// 대표 기기 이름과 (endpoint가 있으면) endpoint별 추천 이름.
export interface GeneratedName {
  name: string;
  endpoints?: { endpointId: string; name: string }[];
}

export async function generateDeviceName(
  device: Device,
  targetLanguage: string,
): Promise<GeneratedName> {
  const summary = summarizeDevice(device);
  // maxTokens를 낮게 잡으면 안 된다: SLM이 reasoning 모델이라 사고 과정
  // (reasoning_content)이 토큰을 먼저 소비하고, 그 뒤에야 최종 content가 나온다.
  const content = await chatComplete(
    buildDeviceNameGenerationPrompt(summary, targetLanguage),
    { temperature: 0 },
  );
  return parseResult(content, device.endpoints ?? []);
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

// SLM 응답에서 대표 이름과 (있으면) endpoint 이름 배열을 뽑아,
// 입력 endpoint(endpointId 보유)와 순서대로 매핑해 반환한다.
function parseResult(
  content: string,
  inputEndpoints: { endpointId?: string; name?: string }[],
): GeneratedName {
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

  if (typeof parsed !== "object" || parsed === null) {
    throw new HttpError(502, "SLM response does not contain a device name");
  }
  const obj = parsed as { name?: unknown; endpoints?: unknown };

  const name = obj.name;
  if (typeof name !== "string" || name.trim() === "") {
    throw new HttpError(502, "SLM response does not contain a device name");
  }

  const result: GeneratedName = { name: name.trim() };

  // endpointId가 있는 입력 endpoint만 매핑 대상으로 삼는다(응답에서 endpointId를 되돌려줘야 하므로).
  const targets = inputEndpoints.filter(
    (e): e is { endpointId: string; name?: string } => typeof e.endpointId === "string",
  );
  if (targets.length === 0) {
    return result;
  }

  const names = Array.isArray(obj.endpoints)
    ? obj.endpoints.filter((n): n is string => typeof n === "string" && n.trim() !== "")
    : [];
  if (names.length === 0) {
    // 입력엔 endpoint가 있는데 SLM이 이름을 안 준 경우: 대표 이름만 반환.
    logger.warn(
      { expected: targets.length },
      "SLM response missing endpoint names; returning device name only",
    );
    return result;
  }
  if (names.length !== targets.length) {
    // 길이 불일치 시 짧은 쪽까지만 매핑한다(순서 기반이라 초과분은 신뢰할 수 없음).
    logger.warn(
      { expected: targets.length, got: names.length },
      "SLM endpoint name count mismatch; mapping the overlap by order",
    );
  }

  const count = Math.min(targets.length, names.length);
  const endpoints: { endpointId: string; name: string }[] = [];
  for (let i = 0; i < count; i++) {
    endpoints.push({ endpointId: targets[i]!.endpointId, name: names[i]!.trim() });
  }
  result.endpoints = endpoints;
  return result;
}
