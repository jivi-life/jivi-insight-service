import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { logger } from "../logger.js";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

// 모든 요청에 requestId를 부여하고(X-Request-Id 헤더로 전달받으면 재사용),
// 응답 완료 시 메서드/경로/상태코드/처리시간을 로깅한다.
// 헬스체크(/health)는 로그 노이즈를 줄이기 위해 debug 레벨로 남긴다.
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const headerRequestId = req.headers["x-request-id"];
  const requestId =
    typeof headerRequestId === "string" && headerRequestId !== ""
      ? headerRequestId
      : randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const level = req.originalUrl.startsWith("/health") ? "debug" : "info";
    logger[level](
      {
        requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Math.round(durationMs * 10) / 10,
      },
      "request completed",
    );
  });

  next();
}
