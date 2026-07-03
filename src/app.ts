import express from "express";
import { healthRouter } from "./routes/health.js";
import { translateRouter } from "./routes/translate.js";
import { errorHandler, notFoundHandler } from "./middlewares/error.js";

export function createApp() {
  const app = express();

  app.use(express.json());

  app.use("/health", healthRouter);
  app.use("/translate", translateRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
