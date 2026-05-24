import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { ILLMProvider, LLMProviderError } from "../types/llm";

export class OpenAIAdapter implements ILLMProvider {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new LLMProviderError("OPENAI_API_KEY is not set");
    }

    this.client = new OpenAI({ apiKey });
    this.model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  }

  async generateResponse(prompt: string, systemPrompt?: string): Promise<string> {
    try {
      const messages: ChatCompletionMessageParam[] = systemPrompt
        ? [
            { role: "system" as const, content: systemPrompt },
            { role: "user" as const, content: prompt },
          ]
        : [{ role: "user" as const, content: prompt }];

      const response = await this.client.chat.completions.create({
        model: this.model,
        messages,
      });

      const content = response.choices[0]?.message?.content?.trim();
      if (!content) {
        throw new LLMProviderError("OpenAI response was empty");
      }

      return content;
    } catch (error) {
      console.error("OpenAIAdapter error:", error);
      throw new LLMProviderError("OpenAI request failed", error);
    }
  }
}
