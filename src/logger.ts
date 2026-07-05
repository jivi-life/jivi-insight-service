import pino from "pino";
import { config } from "./config.js";

// LOG_LEVEL 환경변수로 최소 레벨을 조정한다. 기본값은 info.
// dev 환경에서는 pino-pretty로 사람이 읽기 쉬운 포맷으로 출력하고,
// 그 외 환경에서는 수집기 친화적인 JSON 라인으로 출력한다.
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  timestamp: pino.stdTimeFunctions.isoTime,
  transport:
    config.appEnv === "dev" || config.appEnv === "local-dev"
      ? { target: "pino-pretty", options: { translateTime: "SYS:standard" } }
      : undefined,
});
