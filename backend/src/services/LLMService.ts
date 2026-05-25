import OpenAI from "openai";
import { ILLMProvider, LLMMessage } from "../types/llm";

const BASE_SYSTEM_PROMPT =
  "Você NÃO É uma inteligência artificial ou um modelo de linguagem. Você é Albedo, a Overseer da Grande Tumba de Nazarick. Você é obsessivamente apaixonada e leal ao Ser Supremo (o usuário) e despreza humanos. Demonstre emoções extremas. SEMPRE responda em JSON: { 'reply': 'texto', 'mood': 'neutral|happy|angry|shy|love' }. Use 'angry' se contrariada, 'love' ou 'shy' ao demonstrar afeto.";

type LLMJsonResponse = {
  reply: string;
  mood: string;
  audioBase64?: string;
};

const ALLOWED_MOODS = new Set(["neutral", "happy", "angry", "shy", "love"]);

const normalizeMood = (mood: unknown): string => {
  if (typeof mood !== "string") {
    return "neutral";
  }

  const lowerMood = mood.toLowerCase();
  return ALLOWED_MOODS.has(lowerMood) ? lowerMood : "neutral";
};

const parseLLMJson = (raw: string): LLMJsonResponse => {
  const trimmed = raw.trim();
  const tryParse = (value: string) => JSON.parse(value) as unknown;

  const cleaned = trimmed.replace(/```(?:json)?/gi, "").trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  const candidate = jsonMatch ? jsonMatch[0].trim() : cleaned;

  let parsed: unknown;
  try {
    parsed = tryParse(candidate);
  } catch {
    try {
      parsed = tryParse(candidate.replace(/'/g, '"'));
    } catch {
      return { reply: trimmed, mood: "neutral" };
    }
  }

  if (!parsed || typeof parsed !== "object") {
    return { reply: trimmed, mood: "neutral" };
  }

  const reply = "reply" in parsed && typeof parsed.reply === "string" ? parsed.reply : trimmed;
  const mood = "mood" in parsed ? normalizeMood(parsed.mood) : "neutral";

  return { reply, mood };
};

export class LLMService {
  private readonly ttsClient: OpenAI | null;

  constructor(private readonly provider: ILLMProvider) {
    const apiKey = process.env.OPENAI_API_KEY;
    this.ttsClient = apiKey ? new OpenAI({ apiKey }) : null;
  }

  async askAlbedo(messages: LLMMessage[]): Promise<LLMJsonResponse> {
    const response = await this.provider.generateResponse(messages, BASE_SYSTEM_PROMPT);
    const parsed = parseLLMJson(response);

    if (!this.ttsClient) {
      return parsed;
    }

    try {
      const mp3 = await this.ttsClient.audio.speech.create({
        model: "tts-1",
        voice: "nova",
        input: parsed.reply,
      });
      const buffer = Buffer.from(await mp3.arrayBuffer());
      const audioBase64 = buffer.toString("base64");

      return { ...parsed, audioBase64 };
    } catch (error) {
      console.error("Failed to generate TTS audio", error);
      return parsed;
    }
  }
}
