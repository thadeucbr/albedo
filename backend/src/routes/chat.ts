import { Router, Request, Response } from "express";
import { OpenAIAdapter } from "../adapters/OpenAIAdapter";
import { LLMService } from "../services/LLMService";
import type { LLMMessage } from "../types/llm";

type ChatRequestBody = {
  messages?: LLMMessage[];
};

const router = Router();

router.post("/api/chat", async (req: Request<unknown, unknown, ChatRequestBody>, res: Response) => {
  const { messages } = req.body;
  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: "Messages array is required" });
    return;
  }

  try {
    const provider = new OpenAIAdapter();
    const llmService = new LLMService(provider);
    const response = await llmService.askAlbedo(messages);

    res.status(200).json(response);
  } catch (error) {
    console.error("/api/chat error:", error);
    res.status(500).json({ error: "Failed to generate response" });
  }
});

export default router;
