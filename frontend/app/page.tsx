"use client";

import { useState } from "react";
import { Avatar3D } from "../src/components/Avatar3D";
import { Chat } from "../src/components/Chat";

export default function HomePage() {
  const [isAlbedoTalking, setIsAlbedoTalking] = useState(false);
  const [albedoMood, setAlbedoMood] = useState("neutral");
  const [audioData, setAudioData] = useState<string | null>(null);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,_rgba(208,188,255,0.12),_rgba(0,0,0,0.9)_55%)] text-white">
      <div className="absolute inset-0 z-0">
        <Avatar3D isTalking={isAlbedoTalking} mood={albedoMood} audioData={audioData} />
      </div>
      <div className="relative z-10 flex min-h-screen items-end justify-center px-6 pb-10 pt-20">
        <Chat
          onTalkingStateChange={(isTalking, currentMood) => {
            setIsAlbedoTalking(isTalking);
            if (currentMood) {
              setAlbedoMood(currentMood);
            }
          }}
          setAudioData={setAudioData}
        />
      </div>
    </main>
  );
}
