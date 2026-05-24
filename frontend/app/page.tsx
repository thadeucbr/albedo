import { Chat } from "../src/components/Chat";

export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-black via-zinc-950 to-zinc-900 p-6 text-white">
      <Chat />
    </main>
  );
}
