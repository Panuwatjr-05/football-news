"use client";

import dynamic from "next/dynamic";

// Reads favorites / read history from localStorage, so it renders on the client only.
const TeamPage = dynamic(() => import("./TeamPage"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center text-4xl">
      <span className="animate-bounce">⚽</span>
    </div>
  ),
});

export default function TeamPageClient({ id }: { id: string }) {
  return <TeamPage id={id} />;
}
