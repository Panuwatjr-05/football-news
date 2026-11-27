import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TeamPageClient from "@/components/TeamPageClient";
import { TEAM_BY_ID } from "@/lib/teams";

export async function generateMetadata({ params }: PageProps<"/team/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: `${TEAM_BY_ID[id]?.name ?? "ทีม"} · บอลเดลี่` };
}

export default async function TeamRoute({ params }: PageProps<"/team/[id]">) {
  const { id } = await params;
  if (!TEAM_BY_ID[id]) notFound();
  return <TeamPageClient id={id} />;
}
