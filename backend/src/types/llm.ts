export type LLMMessage = {
  role: string;
  content: string;
};

export interface ILLMProvider {
  generateResponse(messages: LLMMessage[], systemPrompt?: string): Promise<string>;
}

export class LLMProviderError extends Error {
  readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = "LLMProviderError";
    this.cause = cause;
  }
}
