import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MatchView from "@/components/MatchView";
import { Err, NoKey } from "@/components/SidePanels";
import PageHeader from "@/components/PageHeader";
import { getMatchDetail, withEspnScore } from "@/lib/espn";
import { getMatch, NoKeyError } from "@/lib/football";
import type { MatchDetail } from "@/lib/types";

// Scores and events change during the match; ESPN and football-data responses are cached in memory.
export const dynamic = "force-dynamic";

async function load(id: number): Promise<MatchDetail | { error: string }> {
  try {
    const match = await getMatch(id);
    // Extra details are a bonus: the page still works with the score alone.
    const espn = await getMatchDetail(match).catch(() => null);
    return { match: withEspnScore(match, espn), espn };
  } catch (e) {
    if (e instanceof NoKeyError) return { error: "no_key" };
    return { error: (e as Error).message };
  }
}

export async function generateMetadata({ params }: PageProps<"/match/[id]">): Promise<Metadata> {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return { title: "แมตช์ · บอลเดลี่" };
  try {
    const fd = await getMatch(id);
    const m = withEspnScore(fd, await getMatchDetail(fd).catch(() => null));
    const score = m.homeScore !== null ? ` ${m.homeScore}–${m.awayScore} ` : " vs ";
    return { title: `${m.home.name}${score}${m.away.name} · บอลเดลี่` };
  } catch {
    return { title: "แมตช์ · บอลเดลี่" };
  }
}

export default async function MatchRoute({ params }: PageProps<"/match/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const data = await load(id);
  if ("error" in data) {
    if (/404/.test(data.error)) notFound();
    return (
      <div className="min-h-screen">
        <PageHeader />
        <main className="mx-auto max-w-3xl px-4 py-6">{data.error === "no_key" ? <NoKey /> : <Err msg={data.error} />}</main>
      </div>
    );
  }
  return <MatchView data={data} />;
}
