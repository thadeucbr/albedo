"use client";

import { useEffect, useRef, useState } from "react";
import { sendMessageToAlbedo } from "../services/api";

type ChatMessage = {
  id: string;
  role: "user" | "albedo";
  content: string;
};

type ChatProps = {
  onTalkingStateChange?: (isTalking: boolean, mood?: string) => void;
};

export function Chat({ onTalkingStateChange }: ChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isAudioSyncRef = useRef(false);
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
    return () => {
      if (typingRef.current.timer) {
        clearInterval(typingRef.current.timer);
      }
    };
  }, []);

  useEffect(() => {
    if (!isLoading) {
      inputRef.current?.focus();
    }
  }, [isLoading]);

  const stopTypewriter = () => {
    if (typingRef.current.timer) {
      clearInterval(typingRef.current.timer);
      typingRef.current.timer = null;
    }
    if (typingRef.current.messageId) {
      typingRef.current.messageId = null;
      if (!isAudioSyncRef.current) {
        onTalkingStateChange?.(false);
      }
    }
  };

  const latestAlbedoMessage = [...messages].reverse().find((message) => message.role === "albedo");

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
      const { reply, mood, audioBase64 } = await sendMessageToAlbedo(payload);
      const albedoId = createMessageId();
      setMessages((prev) => [
        ...prev,
        { id: albedoId, role: "albedo", content: "" }
      ]);

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }

      if (audioBase64) {
        const audio = new Audio(`data:audio/mp3;base64,${audioBase64}`);
        audioRef.current = audio;
        isAudioSyncRef.current = true;
        audio.onplay = () => onTalkingStateChange?.(true, mood);
        audio.onended = () => {
          onTalkingStateChange?.(false);
          isAudioSyncRef.current = false;
        };
        void audio.play();
      } else {
        isAudioSyncRef.current = false;
      }

      const characters = reply.split("");
      let index = 0;
      if (!audioBase64) {
        onTalkingStateChange?.(true, mood);
      }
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
    <section className="w-full max-w-3xl">
      <div className="rounded-2xl border border-gray-700/70 bg-gray-900/80 p-6 shadow-[0_30px_80px_rgba(0,0,0,0.6)] backdrop-blur-md">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs uppercase tracking-[0.45em] text-amber-300/80 font-['Cinzel']">
            Albedo
          </span>
          <span className="rounded-full border border-amber-400/40 bg-black/30 px-3 py-1 text-[10px] uppercase tracking-[0.3em] text-amber-200">
            Nazarick
          </span>
        </div>

        <div className="min-h-[96px] text-base leading-relaxed text-zinc-100 font-['Cormorant_Garamond']">
          {isLoading && !latestAlbedoMessage?.content ? (
            <p className="text-zinc-400">...</p>
          ) : latestAlbedoMessage?.content ? (
            <p>{latestAlbedoMessage.content}</p>
          ) : (
            <p className="text-zinc-400">Saude a guardia suprema de Nazarick.</p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-3">
          <input
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Fale com sua guardia..."
            disabled={isLoading}
            className="flex-1 border-b border-amber-500/30 bg-transparent px-1 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isLoading}
            className="rounded-full border border-amber-400/40 bg-amber-400/90 px-4 py-2 text-xs font-semibold uppercase tracking-[0.25em] text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? "Canalizando" : "Enviar"}
          </button>
        </form>
      </div>
    </section>
  );
}
