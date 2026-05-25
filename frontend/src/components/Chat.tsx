"use client";

import { useEffect, useRef, useState } from "react";
import { sendMessageToAlbedo } from "../services/api";

type ChatMessage = {
  id: string;
  role: "user" | "albedo";
  content: string;
};

type ChatProps = {
  onTalkingStateChange?: (isTalking: boolean) => void;
  onMoodChange?: (mood: string) => void;
};

export function Chat({ onTalkingStateChange, onMoodChange }: ChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingRef = useRef<{
    timer: ReturnType<typeof setInterval> | null;
    messageId: string | null;
  }>({ timer: null, messageId: null });
  const messageIdRef = useRef(0);

  const createMessageId = () => {
    messageIdRef.current += 1;
    return `msg-${messageIdRef.current}`;
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (typingRef.current.timer) {
        clearInterval(typingRef.current.timer);
      }
    };
  }, []);

  const stopTypewriter = () => {
    if (typingRef.current.timer) {
      clearInterval(typingRef.current.timer);
      typingRef.current.timer = null;
    }
    if (typingRef.current.messageId) {
      typingRef.current.messageId = null;
      onTalkingStateChange?.(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) {
      return;
    }

    stopTypewriter();

    const userMessage: ChatMessage = {
      id: createMessageId(),
      role: "user",
      content: trimmed,
    };
    const nextHistory = [...messages, userMessage];

    setMessages(nextHistory);
    setInput("");
    setIsLoading(true);

    try {
      const payload = nextHistory.map(({ role, content }) => ({ role, content }));
      const { reply, mood } = await sendMessageToAlbedo(payload);
      onMoodChange?.(mood);
      const albedoId = createMessageId();
      setMessages((prev) => [
        ...prev,
        { id: albedoId, role: "albedo", content: "" }
      ]);

      const characters = reply.split("");
      let index = 0;
      onTalkingStateChange?.(true);
      typingRef.current.messageId = albedoId;
      typingRef.current.timer = setInterval(() => {
        index += 1;
        setMessages((prev) =>
          prev.map((message) =>
            message.id === albedoId
              ? { ...message, content: characters.slice(0, index).join("") }
              : message
          )
        );

        if (index >= characters.length) {
          stopTypewriter();
        }
      }, 25);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      setMessages((prev) => [
        ...prev,
        { id: createMessageId(), role: "albedo", content: `Erro: ${message}` }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="mx-auto flex h-[75vh] w-full max-w-4xl flex-col rounded-3xl border border-white/10 bg-gray-900 shadow-[0_25px_60px_rgba(0,0,0,0.55)]">
      <header className="flex items-center justify-between border-b border-white/10 px-6 py-5">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-amber-300/70">
            Nazarick
          </p>
          <h1 className="text-2xl font-semibold text-white">
            Albedo Chat
          </h1>
        </div>
        <span className="rounded-full border border-amber-400/40 bg-black/30 px-3 py-1 text-xs text-amber-200">
          Online
        </span>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        <div className="space-y-4">
          {messages.length === 0 ? (
            <p className="text-sm text-zinc-400">
              Saude a guardia suprema de Nazarick.
            </p>
          ) : (
            messages.map((message) => {
              const isUser = message.role === "user";
              return (
                <div
                  key={message.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-md ${
                      isUser
                        ? "bg-amber-700/80 text-white"
                        : "border border-amber-500/20 bg-gray-800 text-white"
                    }`}
                  >
                    {message.content}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex gap-3 border-t border-white/10 bg-gray-950/70 px-6 py-4"
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Envie sua mensagem..."
          disabled={isLoading}
          className="flex-1 rounded-2xl border border-white/10 bg-gray-900 px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isLoading}
          className="rounded-2xl bg-amber-500 px-5 text-sm font-semibold text-black transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? "Conectando..." : "Enviar"}
        </button>
      </form>
    </section>
  );
}
