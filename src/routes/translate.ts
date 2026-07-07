import { Router } from "express";
import { HttpError } from "../middlewares/error.js";
import {
  translateDeviceInfoItems,
  type TranslatableItem,
} from "../services/exposeTranslator.js";

export const translateRouter = Router();

// 객체 배열을 받아 각 객체의 string value만 번역해 돌려준다.
// key·객체 개수·배열 순서는 그대로 보존한다. 대상 언어는 ?lang= 쿼리(기본 ko).
translateRouter.post("/", async (req, res) => {
  const items = req.body;
  if (!Array.isArray(items)) {
    throw new HttpError(400, "Request body must be a JSON array of objects");
  }

  const lang = typeof req.query.lang === "string" ? req.query.lang : "ko";
  const translated = await translateDeviceInfoItems(items as TranslatableItem[], lang);
  res.json(translated);
});
