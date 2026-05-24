"use client";

import { useState } from "react";
import { sendMessageToAlbedo } from "../services/api";

type ChatMessage = {
  role: "user" | "albedo";
  content: string;
};

export function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) {
      return;
    }

    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setIsLoading(true);

    try {
      const reply = await sendMessageToAlbedo(trimmed);
      setMessages((prev) => [...prev, { role: "albedo", content: reply }]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unexpected error";
      setMessages((prev) => [
        ...prev,
        { role: "albedo", content: `Erro: ${message}` },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="w-full max-w-2xl rounded-3xl border border-red-900/40 bg-gradient-to-br from-zinc-950 via-zinc-900 to-black p-6 shadow-[0_0_40px_rgba(140,0,0,0.35)]">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-red-300/70">
            Nazarick
          </p>
          <h1 className="text-2xl font-semibold text-amber-100">
            Albedo Console
          </h1>
        </div>
        <span className="rounded-full border border-amber-300/40 px-3 py-1 text-xs text-amber-200">
          Online
        </span>
      </header>

      <div className="mb-4 h-[360px] space-y-4 overflow-y-auto rounded-2xl border border-white/5 bg-black/50 p-4">
        {messages.length === 0 ?
          <p className="text-sm text-zinc-400">
            Saude a guardia suprema de Nazarick.
          </p>
        :
          messages.map((message, index) => {
            const isUser = message.role === "user";
            return (
              <div
                key={`${message.role}-${index}`}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-md ${
                    isUser
                      ? "bg-red-600/70 text-white"
                      : "bg-zinc-800/80 text-amber-100"
                  }`}
                >
                  {message.content}
                </div>
              </div>
            );
          })}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-3">
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Envie sua mensagem..."
          disabled={isLoading}
          className="flex-1 rounded-2xl border border-white/10 bg-black/60 px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-red-500/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isLoading}
          className="rounded-2xl bg-amber-300 px-5 text-sm font-semibold text-black transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? "Conectando..." : "Enviar"}
        </button>
      </form>
    </section>
  );
}
