export type ChatApiResponse = {
  reply?: string;
  error?: string;
};

export async function sendMessageToAlbedo(message: string): Promise<string> {
  const trimmed = message.trim();
  if (!trimmed) {
    throw new Error("Message is empty");
  }

  const response = await fetch("http://localhost:3991/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ message: trimmed }),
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

  return data.reply;
}
