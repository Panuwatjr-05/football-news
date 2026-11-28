import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PlayerPageClient from "@/components/PlayerPageClient";
import { PLAYER_BY_ID, PLAYERS } from "@/lib/players";

export function generateStaticParams() {
  return PLAYERS.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/player/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = PLAYER_BY_ID[id];
  return { title: p ? `${p.name} · ${p.nameTh} · บอลเดลี่` : "นักเตะ · บอลเดลี่" };
}

export default async function PlayerRoute({ params }: PageProps<"/player/[id]">) {
  const { id } = await params;
  if (!PLAYER_BY_ID[id]) notFound();
  return <PlayerPageClient id={id} />;
}
