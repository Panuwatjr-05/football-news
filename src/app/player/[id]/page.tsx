import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PlayerPageClient from "@/components/PlayerPageClient";
import { resolvePlayer } from "@/lib/playerLookup";

// Players outside our list are looked up in the scorers list when the page is asked for.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/player/[id]">): Promise<Metadata> {
  const p = await resolvePlayer((await params).id).catch(() => null);
  return { title: p ? (p.nameTh !== p.name ? `${p.name} · ${p.nameTh} · บอลเดลี่` : `${p.name} · บอลเดลี่`) : "นักเตะ · บอลเดลี่" };
}

export default async function PlayerRoute({ params }: PageProps<"/player/[id]">) {
  const player = await resolvePlayer((await params).id).catch(() => null);
  if (!player) notFound();
  return <PlayerPageClient player={player} />;
}
