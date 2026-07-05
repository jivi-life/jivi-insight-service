import express from "express";
import swaggerUi from "swagger-ui-express";
import { healthRouter } from "./routes/health.js";
import { translateRouter } from "./routes/translate.js";
import { generateRouter } from "./routes/generate.js";
import { errorHandler, notFoundHandler } from "./middlewares/error.js";
import { requestLogger } from "./middlewares/requestLogger.js";
import { openApiDocument } from "./docs/openapi.js";

export function createApp() {
  const app = express();

  app.use(requestLogger);
  app.use(express.json());

  app.use("/health", healthRouter);
  app.use("/translate", translateRouter);
  app.use("/generate", generateRouter);

  app.get("/docs/openapi.json", (_req, res) => {
    res.json(openApiDocument);
  });
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
