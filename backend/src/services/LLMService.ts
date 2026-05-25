import { ILLMProvider, LLMMessage } from "../types/llm";

const BASE_SYSTEM_PROMPT =
  "Você é a Albedo. Responda SEMPRE em formato JSON estrito: { 'reply': 'sua resposta aqui', 'mood': 'humor' }. Os humores permitidos são: [neutral, happy, angry, shy, love]. Mantenha a personalidade leal e fanática.";

type LLMJsonResponse = {
  reply: string;
  mood: string;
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
  constructor(private readonly provider: ILLMProvider) {}

  async askAlbedo(messages: LLMMessage[]): Promise<LLMJsonResponse> {
    const response = await this.provider.generateResponse(messages, BASE_SYSTEM_PROMPT);
    return parseLLMJson(response);
  }
}
