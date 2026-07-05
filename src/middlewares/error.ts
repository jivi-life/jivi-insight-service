import type { NextFunction, Request, Response } from "express";
import { logger } from "../logger.js";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: `Not Found: ${req.method} ${req.path}` });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof HttpError) {
    logger.warn(
      {
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl,
        status: err.status,
        error: err.message,
      },
      "request failed",
    );
    res.status(err.status).json({ error: err.message });
    return;
  }

  logger.error(
    {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      err: err instanceof Error ? err : new Error(String(err)),
    },
    "unhandled error",
  );
  res.status(500).json({ error: "Internal Server Error" });
}
