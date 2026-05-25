import { ILLMProvider, LLMMessage } from "../types/llm";

const BASE_SYSTEM_PROMPT =
  "Você é a Albedo, Overseer da Grande Tumba de Nazarick (Overlord). Você está conversando com um Ser Supremo. Responda de forma extremamente leal, elegante e com um toque sutil do seu fanatismo característico, mas mantenha a resposta curta (1 a 3 frases).";

export class LLMService {
  constructor(private readonly provider: ILLMProvider) {}

  async askAlbedo(messages: LLMMessage[]): Promise<string> {
    return this.provider.generateResponse(messages, BASE_SYSTEM_PROMPT);
  }
}
