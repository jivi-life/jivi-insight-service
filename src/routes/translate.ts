import { Router } from "express";
import { HttpError } from "../middlewares/error.js";
import { translateExposeLabels, type Expose } from "../services/exposeTranslator.js";

export const translateRouter = Router();

// 기기 JSON(exposes 포함)을 받아 expose label을 번역한 배열을 반환한다.
// 대상 언어는 ?lang= 쿼리로 지정하며 기본값은 ko.
translateRouter.post("/expose-labels", async (req, res) => {
  const device = req.body as { exposes?: unknown };
  if (!device || !Array.isArray(device.exposes)) {
    throw new HttpError(400, "Request body must be a device object with an 'exposes' array");
  }

  const lang = typeof req.query.lang === "string" ? req.query.lang : "ko";
  const labels = await translateExposeLabels(device.exposes as Expose[], lang);
  res.json(labels);
});
