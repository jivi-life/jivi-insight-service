import dotenv from "dotenv";

const appEnv = process.env.APP_ENV ?? "dev";
dotenv.config({ path: `.env.${appEnv}` });

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key} (env: ${appEnv})`);
  }
  return value;
}

export const config = {
  appEnv,
  port: Number(process.env.PORT ?? 3000),
  slmServerUrl: requireEnv("SLM_SERVER_URL"),
  deviceManagerUrl: requireEnv("DEVICE_MANAGER_URL"),
  // local-dev에서 원격 서버 호출 시 사용. dev(로컬 서버)에서는 없어도 됨.
  slmBearerToken: process.env.SLM_BEARER_TOKEN,
  deviceManagerBearerToken: process.env.DEVICE_MANAGER_BEARER_TOKEN,
} as const;
