import type { Metadata } from "next";
import Link from "next/link";
import PageHeader, { HeaderLink } from "@/components/PageHeader";
import { Err, NoKey } from "@/components/SidePanels";
import { getAllCompScorers, type AllCompScorer } from "@/lib/allScorers";
import { NoKeyError } from "@/lib/football";
import { PLAYER_BY_FD_ID, playerHref, PLAYERS, POSITION_TH } from "@/lib/players";
import { TEAM_BY_ID } from "@/lib/teams";
import type { League } from "@/lib/types";

// Goal counts come from caches that refresh every 10 minutes (cups: every 3 hours).
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "นักเตะ · บอลเดลี่" };

const LEAGUES: { id: League; label: string }[] = [
  { id: "epl", label: "พรีเมียร์ลีก" },
  { id: "laliga", label: "ลาลีกา" },
];
const crestOf = (fdId: number) => `https://crests.football-data.org/${fdId}.png`;
const muted = "text-zinc-500 dark:text-zinc-400";

/** "ลีก 10 · UCL 5 · ถ้วย 1", leaving out competitions without a goal (the league is always shown). */
const breakdown = (s: AllCompScorer) =>
  [`ลีก ${s.league}`, s.ucl ? `UCL ${s.ucl}` : "", s.cups ? `ถ้วย ${s.cups}` : ""].filter(Boolean).join(" · ");

export default async function PlayersRoute({ searchParams }: PageProps<"/players">) {
  const league: League = (await searchParams).league === "laliga" ? "laliga" : "epl";

  let scorers: AllCompScorer[] = [];
  let error: string | null = null;
  try {
    scorers = await getAllCompScorers(league);
  } catch (e) {
    error = e instanceof NoKeyError ? "no_key" : (e as Error).message;
  }
  const top = scorers.slice(0, 20);
  // Players we have a page for who aren't in the top 20, so their pages stay one tap away.
  const inTop = new Set(top.map((t) => t.player.id));
  const others = PLAYERS.filter((p) => p.league === league && !inTop.has(p.fdId));

  return (
    <div className="min-h-screen">
      <PageHeader>
        <HeaderLink href={`/table?league=${league}`}>ตารางคะแนน</HeaderLink>
      </PageHeader>
      <main className="mx-auto max-w-4xl px-4 py-6">
        <h1 className="text-2xl font-bold">นักเตะ</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">ดาวซัลโว 20 อันดับแรกของฤดูกาลนี้ นับรวมทุกรายการ (ลีก, UCL, ถ้วยในประเทศ, ยูโรปาลีก และซูเปอร์คัพ) กดชื่อเพื่อดูสถิติและข่าวล่าสุด</p>

        <nav className="mt-4 inline-flex rounded-lg bg-zinc-100 p-1 text-sm dark:bg-zinc-800" aria-label="เลือกลีก">
          {LEAGUES.map((l) => (
            <Link
              key={l.id}
              href={`/players?league=${l.id}`}
              aria-current={league === l.id ? "page" : undefined}
              className={`rounded-md px-4 py-1.5 font-medium ${
                league === l.id ? "bg-white shadow-sm dark:bg-zinc-700" : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        {error === "no_key" ? (
          <div className="mt-4">
            <NoKey />
          </div>
        ) : error ? (
          <div className="mt-4">
            <Err msg={error} />
          </div>
        ) : null}

        {top.length > 0 && (
          <>
            <h2 className="mb-3 mt-6 font-bold">Top 20 ดาวซัลโว ทุกรายการ</h2>
            <ol className="grid overflow-hidden rounded-xl border border-zinc-200 bg-white sm:grid-cols-2 sm:grid-flow-col sm:grid-rows-10 dark:border-zinc-800 dark:bg-zinc-900">
              {top.map((s, i) => {
                const ours = PLAYER_BY_FD_ID[s.player.id];
                const body = (
                  <>
                    <span
                      className={`w-6 shrink-0 text-center text-sm font-bold tabular-nums ${i < 3 ? "text-pitch-ink" : muted}`}
                      aria-label={`อันดับ ${s.rank}`}
                    >
                      {s.rank}
                    </span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {s.team.crest ? <img src={s.team.crest} alt="" className="h-8 w-8 shrink-0 object-contain" loading="lazy" /> : <span className="h-8 w-8 shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold" lang="en">
                        {s.player.name}
                      </p>
                      <p className={`truncate text-xs ${muted}`}>
                        {ours ? `${POSITION_TH[ours.pos]} · ` : ""}
                        {s.team.name} · {breakdown(s)} · {s.assists} แอสซิสต์
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-lg font-bold tabular-nums leading-tight">{s.goals}</p>
                      <p className={`text-xs ${muted}`}>ประตู</p>
                    </div>
                  </>
                );
                const cls = "flex items-center gap-3 px-4 py-3";
                return (
                  <li key={s.player.id} className="border-b border-zinc-100 sm:[&:nth-child(-n+10)]:border-r dark:border-zinc-800">
                    <Link href={playerHref(s.player.id)} className={`${cls} hover:bg-zinc-50 dark:hover:bg-zinc-800/60`}>
                      {body}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </>
        )}

        {others.length > 0 && (
          <>
            <h2 className="mb-3 mt-8 font-bold">นักเตะคนอื่นที่มีหน้าโปรไฟล์</h2>
            <div className="flex flex-wrap gap-2">
              {others.map((p) => (
                <Link
                  key={p.id}
                  href={`/player/${p.id}`}
                  className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white py-1 pl-1 pr-3 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={crestOf(TEAM_BY_ID[p.team].fdId)} alt="" className="h-6 w-6 object-contain" loading="lazy" />
                  <span lang="en">{p.name}</span>
                </Link>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
