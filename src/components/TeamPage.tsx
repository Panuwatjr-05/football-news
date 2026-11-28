"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { bkkDay, bkkTime, dayLabel } from "@/lib/format";
import { isLive, isUpcoming, useNow, useStored } from "@/lib/stores";
import { TEAM_BY_ID } from "@/lib/teams";
import type { ApiError, Article, Match, NewsResponse } from "@/lib/types";
import ArticleCard, { LeagueChip } from "./ArticleCard";
import { countdown, LiveTicker } from "./LiveBits";
import { Icon } from "./Icon";
import { Crest, Err, Loading, NoKey, TeamName } from "./SidePanels";

type Result = "W" | "D" | "L";

function resultFor(m: Match, fdId: number): Result | null {
  if (m.homeScore === null || m.awayScore === null) return null;
  const mine = m.home.id === fdId ? m.homeScore : m.awayScore;
  const theirs = m.home.id === fdId ? m.awayScore : m.homeScore;
  return mine > theirs ? "W" : mine < theirs ? "L" : "D";
}

const RESULT_STYLE: Record<Result, string> = {
  W: "bg-pitch text-white",
  D: "bg-zinc-600 text-white",
  L: "bg-red-600 text-white",
};
const RESULT_TH: Record<Result, string> = { W: "ชนะ", D: "เสมอ", L: "แพ้" };

function MatchRow({ m, fdId, now }: { m: Match; fdId: number; now: number }) {
  const r = m.status === "FINISHED" ? resultFor(m, fdId) : null;
  const live = isLive(m);
  const showScore = m.homeScore !== null && m.awayScore !== null;
  return (
    <li className={`px-3 py-2.5 text-sm ${live ? "bg-red-50/60 dark:bg-red-950/20" : ""}`}>
      <div className="mb-1 flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
        <span className="truncate">{m.competition}</span>
        <span className="ml-auto shrink-0">
          {dayLabel(bkkDay(m.utcDate))} {bkkTime(m.utcDate)}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          {[
            { t: m.home, s: m.homeScore },
            { t: m.away, s: m.awayScore },
          ].map(({ t, s }, i) => (
            <div key={i} className="flex items-center gap-2">
              <Crest src={t.crest} />
              <TeamName t={t} className={t.id === fdId ? "font-semibold" : ""} />
              <span className={`ml-auto font-semibold tabular-nums ${live ? "text-red-600" : ""}`}>{showScore ? s : ""}</span>
            </div>
          ))}
        </div>
        {r && (
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${RESULT_STYLE[r]}`} title={RESULT_TH[r]}>
            {r}
          </span>
        )}
        {live && <span className="shrink-0 text-xs font-bold text-red-600">LIVE</span>}
        {isUpcoming(m) && (
          <span className="shrink-0 text-xs font-semibold text-pitch-ink">{countdown(new Date(m.utcDate).getTime() - now)}</span>
        )}
      </div>
    </li>
  );
}

export default function TeamPage({ id }: { id: string }) {
  const team = TEAM_BY_ID[id];
  const now = useNow();
  const [matches, setMatches] = useState<Match[] | ApiError | null>(null);
  const [news, setNews] = useState<Article[] | null>(null);
  const [favorites, setFavorites] = useStored<string[]>("favorites", []);
  const [readIds, setReadIds] = useStored<string[]>("read", []);
  const [saved, setSaved] = useStored<Article[]>("saved", []);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    fetch(`/api/team/${id}`)
      .then((r) => r.json())
      .then((d) => setMatches("error" in d ? d : d.matches))
      .catch(() => setMatches({ error: "upstream" }));
  }, [id, attempt]);
  useEffect(() => {
    fetch("/api/news")
      .then((r) => r.json())
      .then((d: NewsResponse) => setNews(d.items.filter((a) => a.teams.includes(id))))
      .catch(() => setNews([]));
  }, [id]);

  const fav = favorites.includes(id);
  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const savedSet = useMemo(() => new Set(saved.map((a) => a.id)), [saved]);

  const list = Array.isArray(matches) ? matches : [];
  const crest = list.flatMap((m) => [m.home, m.away]).find((t) => t.id === team.fdId)?.crest;
  const recent = list.filter((m) => m.status === "FINISHED").slice(-5).reverse();
  const upcoming = list.filter((m) => isUpcoming(m) || isLive(m)).slice(0, 5);
  const form = [...recent].reverse().map((m) => resultFor(m, team.fdId)).filter((r): r is Result => !!r);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/85 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800">
            <Icon name="arrowLeft" />
            กลับหน้าข่าว
          </Link>
          <span className="ml-auto inline-flex items-center gap-1.5 text-sm font-bold">
            <Icon name="ball" className="h-5 w-5 text-pitch-ink" />
            บอลเดลี่
          </span>
        </div>
        <LiveTicker />
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {/* team header */}
        <div className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          {crest ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={crest} alt="" className="h-16 w-16 object-contain" />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center text-zinc-300 dark:text-zinc-600">
              <Icon name="ball" className="h-12 w-12" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="mb-1">
              <LeagueChip league={team.league} />
            </div>
            <h1 className="text-2xl font-bold text-balance break-words">{team.name}</h1>
            {form.length > 0 && (
              <div className="mt-1.5 flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
                ฟอร์ม 5 นัด
                {form.map((r, i) => (
                  <span key={i} className={`flex h-5 w-5 items-center justify-center rounded text-xs font-bold ${RESULT_STYLE[r]}`}>
                    {r}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={() => setFavorites(fav ? favorites.filter((f) => f !== id) : [...favorites, id])}
            className={`inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition sm:w-auto ${
              fav
                ? "border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"
                : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            }`}
          >
            <Icon name="star" filled={fav} className={`h-4 w-4 ${fav ? "text-amber-500" : ""}`} />
            {fav ? "ทีมโปรด" : "เพิ่มเป็นทีมโปรด"}
          </button>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* news */}
          <section>
            <h2 className="mb-3 font-bold">ข่าวล่าสุด {news && <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">({news.length})</span>}</h2>
            {!news ? (
              <Loading />
            ) : news.length === 0 ? (
              <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:text-zinc-400 dark:border-zinc-700">
                ยังไม่มีข่าวของทีมนี้ในช่วง 7 วัน
              </p>
            ) : (
              <div className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white empty:hidden dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                {news.map((a) => (
                  <ArticleCard
                    key={a.id}
                    a={a}
                    now={now}
                    read={readSet.has(a.id)}
                    saved={savedSet.has(a.id)}
                    onOpen={(x) => setReadIds((p) => (p.includes(x.id) ? p : [x.id, ...p].slice(0, 2000)))}
                    onToggleSave={(x) =>
                      setSaved((p) => (p.some((s) => s.id === x.id) ? p.filter((s) => s.id !== x.id) : [x, ...p]))
                    }
                  />
                ))}
              </div>
            )}
          </section>

          {/* fixtures & results */}
          <aside className="space-y-6">
            {matches && !Array.isArray(matches) ? (
              matches.error === "no_key" ? <NoKey /> : <Err msg={matches.message} onRetry={() => (setMatches(null), setAttempt((n) => n + 1))} />
            ) : !matches ? (
              <Loading />
            ) : (
              <>
                <div>
                  <h2 className="mb-2 font-bold">โปรแกรมถัดไป</h2>
                  {upcoming.length === 0 ? (
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">ยังไม่มีโปรแกรมใน 60 วันข้างหน้า</p>
                  ) : (
                    <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                      {upcoming.map((m) => (
                        <MatchRow key={m.id} m={m} fdId={team.fdId} now={now} />
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h2 className="mb-2 font-bold">ผล 5 นัดล่าสุด</h2>
                  {recent.length === 0 ? (
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">ยังไม่มีผลการแข่งขันใน 60 วันที่ผ่านมา</p>
                  ) : (
                    <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                      {recent.map((m) => (
                        <MatchRow key={m.id} m={m} fdId={team.fdId} now={now} />
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
