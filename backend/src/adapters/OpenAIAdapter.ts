import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { ILLMProvider, LLMMessage, LLMProviderError } from "../types/llm";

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

  async generateResponse(messages: LLMMessage[], systemPrompt?: string): Promise<string> {
    try {
      const normalizedMessages = messages.map((message) => {
        const role = this.normalizeRole(message.role);
        return {
          role,
          content: message.content,
        } as ChatCompletionMessageParam;
      });

      const payloadMessages: ChatCompletionMessageParam[] = systemPrompt
        ? [{ role: "system", content: systemPrompt }, ...normalizedMessages]
        : normalizedMessages;

      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: payloadMessages,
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

  private normalizeRole(role: string): ChatCompletionMessageParam["role"] {
    if (role === "albedo") {
      return "assistant";
    }

    if (role === "assistant" || role === "system" || role === "user") {
      return role;
    }

    return "user";
  }
}
