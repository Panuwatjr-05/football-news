"use client";

import dynamic from "next/dynamic";
import type { Player } from "@/lib/players";
import PageSkeleton from "./PageSkeleton";

// Reads read history / saved stories from localStorage, so it renders on the client only.
const PlayerPage = dynamic(() => import("./PlayerPage"), { ssr: false, loading: PageSkeleton });

export default function PlayerPageClient({ player }: { player: Player }) {
  return <PlayerPage player={player} />;
}
