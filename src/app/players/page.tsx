import type { Metadata } from "next";
import Link from "next/link";
import PageHeader, { HeaderLink } from "@/components/PageHeader";
import { Crest, Err, NoKey } from "@/components/SidePanels";
import { getScorers, NoKeyError } from "@/lib/football";
import { PLAYER_BY_FD_ID, PLAYERS, POSITION_TH } from "@/lib/players";
import { TEAM_BY_ID } from "@/lib/teams";
import type { League, ScorerRow } from "@/lib/types";

// Goal counts come from an in-memory cache that refreshes every 10 minutes.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "นักเตะ · บอลเดลี่" };

const LEAGUES: { id: League; label: string }[] = [
  { id: "epl", label: "พรีเมียร์ลีก" },
  { id: "laliga", label: "ลาลีกา" },
];
const crestOf = (fdId: number) => `https://crests.football-data.org/${fdId}.png`;
const muted = "text-zinc-500 dark:text-zinc-400";

export default async function PlayersRoute({ searchParams }: PageProps<"/players">) {
  const league: League = (await searchParams).league === "laliga" ? "laliga" : "epl";

  let scorers: ScorerRow[] = [];
  let error: string | null = null;
  try {
    scorers = await getScorers(league === "epl" ? "PL" : "PD");
  } catch (e) {
    error = e instanceof NoKeyError ? "no_key" : (e as Error).message;
  }
  const byFd = new Map(scorers.map((s) => [s.player.id, s]));
  // Famous players, most goals first; the list order breaks ties.
  const stars = PLAYERS.filter((p) => p.league === league)
    .map((p, i) => ({ p, s: byFd.get(p.fdId), i }))
    .sort((a, b) => (b.s?.goals ?? 0) - (a.s?.goals ?? 0) || a.i - b.i);
  const top = scorers.slice(0, 10);

  return (
    <div className="min-h-screen">
      <PageHeader>
        <HeaderLink href={`/table?league=${league}`}>ตารางคะแนน</HeaderLink>
      </PageHeader>
      <main className="mx-auto max-w-4xl px-4 py-6">
        <h1 className="text-2xl font-bold">นักเตะ</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">นักเตะดังของแต่ละลีก กดชื่อเพื่อดูสถิติฤดูกาลนี้และข่าวล่าสุด</p>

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

        <h2 className="mb-3 mt-6 font-bold">นักเตะดัง</h2>
        <ul className="grid overflow-hidden rounded-xl border border-zinc-200 bg-white sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900">
          {stars.map(({ p, s }) => {
            const team = TEAM_BY_ID[p.team];
            return (
              <li key={p.id} className="border-b border-zinc-100 sm:odd:border-r dark:border-zinc-800">
                <Link href={`/player/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={crestOf(team.fdId)} alt="" className="h-8 w-8 shrink-0 object-contain" loading="lazy" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold" lang="en">
                      {p.name}
                    </p>
                    <p className={`truncate text-xs ${muted}`}>
                      {POSITION_TH[p.pos]} · {team.name}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-lg font-bold tabular-nums leading-tight">{s?.goals ?? 0}</p>
                    <p className={`text-xs ${muted}`}>ประตู</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>

        {top.length > 0 && (
          <>
            <h2 className="mb-3 mt-8 font-bold">ดาวซัลโว 10 อันดับ</h2>
            <div className="rounded-xl border border-zinc-200 bg-white px-3 sm:px-4 dark:border-zinc-800 dark:bg-zinc-900">
              <table className="w-full text-sm">
                <thead className={`text-xs ${muted}`}>
                  <tr>
                    <th scope="col" className="w-8 py-1.5 text-left font-medium">
                      #
                    </th>
                    <th scope="col" className="py-1.5 text-left font-medium">
                      นักเตะ
                    </th>
                    <th scope="col" className="w-12 py-1.5 text-right font-medium">
                      นัด
                    </th>
                    <th scope="col" className="w-14 py-1.5 text-right font-medium">
                      แอสซิสต์
                    </th>
                    <th scope="col" className="w-12 py-1.5 text-right font-medium">
                      ประตู
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {top.map((s) => {
                    const ours = PLAYER_BY_FD_ID[s.player.id];
                    return (
                      <tr key={s.player.id} className="border-t border-zinc-100 dark:border-zinc-800">
                        <td className={`py-2 tabular-nums ${muted}`}>{s.rank}</td>
                        <td className="py-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <Crest src={s.team.crest} />
                            <div className="min-w-0">
                              {ours ? (
                                <Link href={`/player/${ours.id}`} className="font-medium hover:text-pitch-ink hover:underline" lang="en">
                                  {s.player.name}
                                </Link>
                              ) : (
                                <span className="font-medium" lang="en">
                                  {s.player.name}
                                </span>
                              )}
                              <span className={`ml-1.5 text-xs ${muted}`}>{s.team.name}</span>
                            </div>
                          </div>
                        </td>
                        <td className={`py-2 text-right tabular-nums ${muted}`}>{s.played}</td>
                        <td className={`py-2 text-right tabular-nums ${muted}`}>{s.assists}</td>
                        <td className="py-2 text-right font-semibold tabular-nums">{s.goals}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
