"use client";

import { useState } from "react";
import { Avatar3D } from "../src/components/Avatar3D";
import { Chat } from "../src/components/Chat";

export default function HomePage() {
  const [isAlbedoTalking, setIsAlbedoTalking] = useState(false);
  const [albedoMood, setAlbedoMood] = useState("neutral");

  return (
    <main className="min-h-screen bg-gradient-to-br from-black via-zinc-950 to-zinc-900 text-white">
      <div className="mx-auto grid min-h-screen w-full max-w-7xl grid-cols-1 gap-6 px-6 py-8 lg:grid-cols-[1.6fr_1fr]">
        <section className="relative min-h-[60vh] overflow-hidden rounded-3xl border border-white/10 bg-black/50 shadow-[0_30px_80px_rgba(0,0,0,0.6)]">
          <Avatar3D isTalking={isAlbedoTalking} mood={albedoMood} />
        </section>
        <div className="flex items-center justify-center">
          <Chat
            onTalkingStateChange={(isTalking, currentMood) => {
              setIsAlbedoTalking(isTalking);
              if (currentMood) {
                setAlbedoMood(currentMood);
              }
            }}
          />
        </div>
      </div>
    </main>
  );
}
