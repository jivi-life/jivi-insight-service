import { Router } from "express";
import { HttpError } from "../middlewares/error.js";
import { generateDeviceName, type Device } from "../services/deviceNameGenerator.js";

export const generateRouter = Router();

// 기기 JSON을 받아 사용자 친화적인 기기 이름을 생성해 반환한다.
// 대상 언어는 ?lang= 쿼리로 지정하며 기본값은 ko.
generateRouter.post("/device-name", async (req, res) => {
  const device = req.body as Device | null;
  if (
    !device ||
    typeof device !== "object" ||
    Array.isArray(device) ||
    (device.vendor === undefined &&
      device.model === undefined &&
      device.description === undefined &&
      device.exposes === undefined)
  ) {
    throw new HttpError(
      400,
      "Request body must be a device object with at least one of: vendor, model, description, exposes",
    );
  }

  const lang = typeof req.query.lang === "string" ? req.query.lang : "ko";
  // { name } 또는 endpoints가 있으면 { name, endpoints: [{endpointId, name}, ...] }
  const result = await generateDeviceName(device, lang);
  res.json(result);
});
