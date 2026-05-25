export type ChatApiResponse = {
  reply?: string;
  mood?: string;
  audioBase64?: string;
  error?: string;
};

export type ChatMessagePayload = {
  role: string;
  content: string;
};

export type ChatApiResult = {
  reply: string;
  mood: string;
  audioBase64?: string;
};

export async function sendMessageToAlbedo(
  messages: ChatMessagePayload[]
): Promise<{ reply: string; mood: string; audioBase64?: string }> {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error("Messages array is empty");
  }

  const response = await fetch("http://localhost:3991/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ messages }),
  });

  let data: ChatApiResponse | null = null;
  try {
    data = (await response.json()) as ChatApiResponse;
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errorMessage = data?.error || "Failed to send message";
    throw new Error(errorMessage);
  }

  if (!data?.reply) {
    throw new Error("Empty response from server");
  }

  return {
    reply: data.reply,
    mood: data.mood ?? "neutral",
    audioBase64: data.audioBase64,
  };
}
