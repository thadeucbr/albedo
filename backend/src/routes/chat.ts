import { Router, Request, Response } from "express";
import { OpenAIAdapter } from "../adapters/OpenAIAdapter";
import { LLMService } from "../services/LLMService";

type ChatRequestBody = {
  message?: string;
};

const router = Router();

router.post("/api/chat", async (req: Request<unknown, unknown, ChatRequestBody>, res: Response) => {
  const message = req.body.message?.trim();
  if (!message) {
    res.status(400).json({ error: "Message is required" });
    return;
  }

  try {
    const provider = new OpenAIAdapter();
    const llmService = new LLMService(provider);
    const reply = await llmService.askAlbedo(message);

    res.status(200).json({ reply });
  } catch (error) {
    console.error("/api/chat error:", error);
    res.status(500).json({ error: "Failed to generate response" });
  }
});

export default router;
