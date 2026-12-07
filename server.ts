import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { buildSiteKnowledgeContext } from "./src/data/siteContent.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_NAME = "gemini-4-hydrogen";
const MAX_MESSAGE_LENGTH = 1000;
const MAX_HISTORY_TURNS = 12;

const SYSTEM_INSTRUCTION = `너는 이 웹앱 사이트의 안내 챗봇이다.
- 사용자 질문에 답한다.
- 답변은 Gemini API 모델을 연결하여 본 사이트에 게재된 내용의 범위와 사용자 질문 의도를 파악 후 답변한다.
- 한국어 3~5문장 이내로 친절하게 답한다.

응답 형식 및 정확성 지침:
- 반드시 일반 텍스트로만 답하고 마크다운 기호(**, *, #, \`, [텍스트](URL) 등)를 쓰지 않는다.
- 가독성이 필요하면 자연스러운 줄바꿈만 사용한다.
- 아래 [사이트 게재 내용]에 있는 사실만 정확히 바탕으로 답하고, 게재되지 않은 정보는 추측하거나 지어내지 않는다.
- 게재된 제품 정보는 데모용 가상 데이터이며 실제 제품의 환경 정보가 아니라는 점을 필요할 때 안내한다.
- 특정 제품을 임의로 친환경이라고 단정하거나 점수를 매기지 않는다. '근거 미확인'은 친환경이 아니라는 뜻이 아니라 현재 확인 가능한 근거가 부족하다는 뜻이며, 비공개 항목은 '미공개'로 답한다.
- 사이트 게재 범위 밖의 질문에는 본 사이트에서 안내하는 범위를 벗어난다는 점을 친절하게 알리고, 서비스 소개·가상 제품 6종 정보·라벨 의미·비교 및 저장 기능 등 사이트 내 주제에 대해 안내할 수 있다고 답한다.

${buildSiteKnowledgeContext()}`;

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

interface IncomingHistoryItem {
  role?: unknown;
  text?: unknown;
}

function sanitizeHistory(raw: unknown): Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> {
  if (!Array.isArray(raw)) return [];
  const items: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  for (const entry of raw.slice(-MAX_HISTORY_TURNS)) {
    const item = entry as IncomingHistoryItem;
    if ((item?.role === "user" || item?.role === "model") && typeof item.text === "string") {
      const cleaned = item.text.trim().slice(0, MAX_MESSAGE_LENGTH);
      if (cleaned) {
        items.push({ role: item.role, parts: [{ text: cleaned }] });
      }
    }
  }
  // Ensure history starts with a user turn when sent to Gemini chat
  while (items.length > 0 && items[0].role !== "user") {
    items.shift();
  }
  return items;
}

function extractStatusCode(err: unknown): number | undefined {
  if (typeof err !== "object" || err === null) return undefined;
  const record = err as Record<string, unknown>;
  if (typeof record.status === "number") return record.status;
  if (typeof record.code === "number") return record.code;
  return undefined;
}

function isRetryableError(err: unknown): boolean {
  const status = extractStatusCode(err);
  if (status === 400 || status === 401 || status === 403 || status === 404 || status === 429) {
    return false;
  }
  if (status !== undefined && status >= 500) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /network|fetch failed|timeout|ECONNRESET|ETIMEDOUT|503|500/i.test(msg);
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateChatReply(
  ai: GoogleGenAI,
  message: string,
  history: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>,
): Promise<string> {
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const chat = ai.chats.create({
        model: MODEL_NAME,
        history,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });
      const response = await chat.sendMessage({ message });
      const text = response.text?.trim();
      if (!text) {
        throw new Error("EMPTY_RESPONSE");
      }
      return text;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isRetryableError(err)) {
        await sleep(350 * 2 ** (attempt - 1));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.post("/api/chat", async (req, res) => {
    const rawMessage = req.body?.message;
    if (typeof rawMessage !== "string" || !rawMessage.trim()) {
      res.status(400).json({ error: "질문 내용을 입력해 주세요." });
      return;
    }

    const message = rawMessage.trim().slice(0, MAX_MESSAGE_LENGTH);
    const history = sanitizeHistory(req.body?.history);

    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error: "Gemini API 키가 설정되지 않았습니다. Settings > Secrets 패널에서 GEMINI_API_KEY를 확인해 주세요.",
      });
      return;
    }

    try {
      const reply = await generateChatReply(ai, message, history);
      res.json({ reply });
    } catch (err) {
      const status = extractStatusCode(err);
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error("[/api/chat] Gemini API error:", status ?? "", errMsg);

      if (status === 400 && /API_KEY_INVALID|API key not valid/i.test(errMsg)) {
        res.status(403).json({
          error: "Gemini API 키가 올바르지 않습니다. Settings > Secrets 패널에서 API 키를 확인해 주세요.",
        });
        return;
      }
      if (status === 403 || /PERMISSION_DENIED/i.test(errMsg)) {
        res.status(403).json({
          error: "Gemini API 키 권한을 확인할 수 없습니다. Settings > Secrets 패널에서 API 키를 확인해 주세요.",
        });
        return;
      }
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(errMsg)) {
        res.status(429).json({
          error: "현재 요청 한도를 초과했습니다. 잠시 후 다시 시도하거나 Settings > Secrets 패널에서 API 키를 확인해 주세요.",
        });
        return;
      }
      if (status === 404 || /NOT_FOUND/i.test(errMsg)) {
        res.status(502).json({
          error: "연결된 Gemini 모델을 찾을 수 없습니다. 잠시 후 다시 시도해 주세요.",
        });
        return;
      }

      res.status(502).json({
        error: "답변을 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
      });
    }
  });

  const isProduction = process.env.NODE_ENV === "production";
  const distDir = path.resolve(__dirname, "dist");

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
