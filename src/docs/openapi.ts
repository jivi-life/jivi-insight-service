import type { OpenAPIV3 } from "openapi-types";

export const openApiDocument: OpenAPIV3.Document = {
  openapi: "3.0.3",
  info: {
    title: "Jivi Insight Service",
    version: "1.0.0",
    description: "SLM 기반 인사이트/번역 API",
  },
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "헬스 체크",
        responses: {
          "200": {
            description: "서비스 정상",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: { type: "string", example: "ok" },
                    timestamp: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/translate/expose-labels": {
      post: {
        tags: ["Translate"],
        summary: "expose label 번역",
        description:
          "기기 JSON(exposes 포함)을 받아 expose label을 번역한 배열을 반환한다. 입력 exposes와 같은 순서/길이로 반환된다.",
        parameters: [
          {
            name: "lang",
            in: "query",
            required: false,
            description: "대상 언어 코드 (기본값: ko)",
            schema: { type: "string", default: "ko" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["exposes"],
                properties: {
                  exposes: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Expose" },
                  },
                },
              },
              example: {
                exposes: [
                  { label: "State", description: "On/off state of this light" },
                  { label: "Brightness", description: "Brightness of this light" },
                ],
              },
            },
          },
        },
        responses: {
          "200": {
            description: "번역된 label 배열",
            content: {
              "application/json": {
                schema: { type: "array", items: { type: "string" } },
                example: ["상태", "밝기"],
              },
            },
          },
          "400": {
            description: "요청 본문에 exposes 배열이 없음",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
              },
            },
          },
          "502": {
            description: "SLM 응답 파싱 실패 또는 개수 불일치",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
              },
            },
          },
        },
      },
    },
    "/generate/device-name": {
      post: {
        tags: ["Generate"],
        summary: "기기 이름 생성",
        description:
          "기기 JSON을 받아 SLM으로 사용자 친화적인 기기 이름을 생성해 반환한다. vendor/model/description/exposes 등 이름 생성에 유용한 필드만 사용하며 나머지는 무시된다.",
        parameters: [
          {
            name: "lang",
            in: "query",
            required: false,
            description: "대상 언어 코드 (기본값: ko)",
            schema: { type: "string", default: "ko" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                description:
                  "기기 JSON. vendor, model, description, exposes 중 하나 이상이 필요하다.",
                properties: {
                  vendor: { type: "string" },
                  model: { type: "string" },
                  description: { type: "string" },
                  endpoints: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: { name: { type: "string" } },
                    },
                  },
                  exposes: {
                    type: "array",
                    items: { $ref: "#/components/schemas/Expose" },
                  },
                },
              },
              example: {
                vendor: "Aqara",
                model: "QBKG39LM",
                description: "Smart wall switch E1 (no neutral, double rocker)",
                endpoints: [{ name: "left" }, { name: "right" }],
                exposes: [
                  { label: "State", role: "primary", endpoint: "left" },
                  { label: "State", role: "primary", endpoint: "right" },
                ],
              },
            },
          },
        },
        responses: {
          "200": {
            description: "생성된 기기 이름",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { name: { type: "string" } },
                },
                example: { name: "아카라 스마트 벽 스위치 (2구)" },
              },
            },
          },
          "400": {
            description: "요청 본문이 기기 객체가 아님",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
              },
            },
          },
          "502": {
            description: "SLM 호출 실패 또는 응답 파싱 실패",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Error" },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Expose: {
        type: "object",
        properties: {
          label: { type: "string", description: "표시용 label. 없으면 property를 사용" },
          property: { type: "string" },
          description: { type: "string", description: "번역 힌트로 사용되는 설명" },
          role: {
            type: "string",
            description: "expose 역할 (primary/config/diagnostic). 기기 이름 생성 시 primary만 사용",
          },
          endpoint: { type: "string", description: "다중 엔드포인트 기기의 endpoint 이름" },
        },
      },
      Error: {
        type: "object",
        properties: {
          error: { type: "string" },
        },
      },
    },
  },
};
