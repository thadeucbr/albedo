import Anthropic from "@anthropic-ai/sdk";
import { ILLMProvider, LLMMessage, LLMProviderError } from "../types/llm";

export class AnthropicAdapter implements ILLMProvider {
  private readonly client: Anthropic;
  private readonly model: string;

  constructor() {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new LLMProviderError("ANTHROPIC_API_KEY is not set");
    }

    this.client = new Anthropic({ apiKey });
    this.model = process.env.ANTHROPIC_MODEL ?? "claude-3-5-sonnet-20240620";
  }

  async generateResponse(messages: LLMMessage[], systemPrompt?: string): Promise<string> {
    try {
      const normalizedMessages = messages.map((message) => ({
        role: this.normalizeRole(message.role),
        content: message.content,
      }));

      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 300,
        messages: normalizedMessages,
        system: systemPrompt,
      });

      const content = response.content[0];
      if (!content || content.type !== "text" || !content.text.trim()) {
        throw new LLMProviderError("Anthropic response was empty");
      }

      return content.text.trim();
    } catch (error) {
      console.error("AnthropicAdapter error:", error);
      throw new LLMProviderError("Anthropic request failed", error);
    }
  }

  private normalizeRole(role: string): "user" | "assistant" {
    if (role === "assistant" || role === "albedo") {
      return "assistant";
    }

    return "user";
  }
}
