"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ageOn, detectPlayers, PLAYER_BY_ID, PLAYERS, POSITION_TH } from "@/lib/players";
import { useNow, useStored } from "@/lib/stores";
import { TEAM_BY_ID } from "@/lib/teams";
import type { ApiError, Article, NewsResponse, PlayerStats, ScorerRow } from "@/lib/types";
import ArticleCard, { LeagueChip } from "./ArticleCard";
import { Icon } from "./Icon";
import PageHeader, { HeaderLink } from "./PageHeader";
import { Err, Loading, NoKey } from "./SidePanels";

const LEAGUE_TH = { epl: "พรีเมียร์ลีก", laliga: "ลาลีกา" };
const crestOf = (fdId: number) => `https://crests.football-data.org/${fdId}.png`;

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="mt-0.5 text-2xl font-bold tabular-nums leading-tight">
        {value}
        {sub && <span className="ml-1 text-xs font-normal text-zinc-500 dark:text-zinc-400">{sub}</span>}
      </dd>
    </div>
  );
}

/** Goals, assists and appearances in one competition, or a note that there are none yet. */
function CompetitionStats({ title, row, total, empty }: { title: string; row: ScorerRow | null; total?: number; empty: string }) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 flex items-baseline gap-2">
        <h3 className="font-bold">{title}</h3>
        {row && total !== undefined && (
          <span className="ml-auto text-sm text-zinc-600 dark:text-zinc-300">
            ดาวซัลโวอันดับ <b className="tabular-nums">{row.rank}</b>
          </span>
        )}
      </div>
      {row ? (
        <dl className="grid grid-cols-3 gap-x-4 gap-y-4 sm:grid-cols-5">
          <Stat label="ประตู" value={row.goals} />
          <Stat label="แอสซิสต์" value={row.assists} />
          <Stat label="ลงเล่น" value={row.played} sub="นัด" />
          <Stat label="ยิงจุดโทษ" value={row.penalties} />
          <Stat label="ประตูต่อนัด" value={row.played ? (row.goals / row.played).toFixed(2) : "–"} />
        </dl>
      ) : (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{empty}</p>
      )}
    </section>
  );
}

export default function PlayerPage({ id }: { id: string }) {
  const player = PLAYER_BY_ID[id];
  const team = TEAM_BY_ID[player.team];
  const now = useNow();
  const [stats, setStats] = useState<PlayerStats | ApiError | null>(null);
  const [news, setNews] = useState<Article[] | null>(null);
  const [readIds, setReadIds] = useStored<string[]>("read", []);
  const [saved, setSaved] = useStored<Article[]>("saved", []);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    fetch(`/api/player/${id}`)
      .then((r) => r.json())
      .then(setStats)
      .catch(() => setStats({ error: "upstream" }));
  }, [id, attempt]);
  useEffect(() => {
    fetch("/api/news")
      .then((r) => r.json())
      .then((d: NewsResponse) => setNews(d.items.filter((a) => detectPlayers(`${a.title} ${a.summary}`).includes(id))))
      .catch(() => setNews([]));
  }, [id]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const savedSet = useMemo(() => new Set(saved.map((a) => a.id)), [saved]);
  const data = stats && !("error" in stats) ? stats : null;
  const person = data?.person;
  const teammates = PLAYERS.filter((p) => p.team === player.team && p.id !== id);

  return (
    <div className="min-h-screen">
      <PageHeader>
        <HeaderLink href="/players">นักเตะ</HeaderLink>
        <HeaderLink href={`/table?league=${player.league}`}>
          <Icon name="trophy" />
          <span className="hidden sm:inline">ตารางคะแนน</span>
        </HeaderLink>
      </PageHeader>

      <main className="mx-auto max-w-4xl px-4 py-6">
        {/* profile */}
        <section className="flex flex-wrap items-center gap-5 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900" aria-labelledby="player-name">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-zinc-100 dark:bg-zinc-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={crestOf(team.fdId)} alt="" className="h-12 w-12 object-contain" />
            {person?.shirtNumber ? (
              <span className="absolute -bottom-2 -right-2 rounded-lg bg-black px-2 py-0.5 text-sm font-black tabular-nums text-white">
                {person.shirtNumber}
              </span>
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1">
              <LeagueChip league={player.league} />
            </div>
            <h1 id="player-name" className="text-2xl font-bold leading-tight text-balance sm:text-3xl" lang="en">
              {player.name}
            </h1>
            <p className="mt-0.5 text-zinc-600 dark:text-zinc-300">{player.nameTh}</p>
            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-zinc-600 dark:text-zinc-300">
              <span>{POSITION_TH[player.pos]}</span>
              {person?.dateOfBirth && <span>อายุ {ageOn(person.dateOfBirth, now)} ปี</span>}
              {person?.nationality && <span lang="en">{person.nationality}</span>}
              <Link href={`/team/${team.id}`} className="font-medium text-pitch-ink hover:underline">
                {team.name}
              </Link>
            </p>
          </div>
        </section>

        {/* season stats */}
        <h2 className="mb-3 mt-8 text-lg font-bold">สถิติฤดูกาลนี้</h2>
        {!stats ? (
          <Loading />
        ) : "error" in stats ? (
          stats.error === "no_key" ? <NoKey /> : <Err msg={stats.message} onRetry={() => (setStats(null), setAttempt((n) => n + 1))} />
        ) : (
          <div className="space-y-3">
            <CompetitionStats
              title={LEAGUE_TH[player.league]}
              row={stats.league}
              total={stats.leagueScorers}
              empty="ยังไม่ได้ยิงประตูในลีกฤดูกาลนี้"
            />
            <CompetitionStats title="ยูฟ่า แชมเปียนส์ลีก" row={stats.ucl} empty="ยังไม่ได้ยิงประตูในแชมเปียนส์ลีกฤดูกาลนี้ หรือทีมไม่ได้แข่งรายการนี้" />
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              นับจากรายชื่อผู้ทำประตูของ football-data.org อัปเดตทุก 10 นาที นักเตะที่ยังไม่มีประตูจะยังไม่มีจำนวนนัดที่ลงเล่น
            </p>
          </div>
        )}

        {/* news */}
        <h2 className="mb-3 mt-8 text-lg font-bold">
          ข่าวของ {player.nameTh.split(" ").at(-1)}
          {news && <span className="ml-2 text-sm font-normal text-zinc-500 dark:text-zinc-400">{news.length}</span>}
        </h2>
        {!news ? (
          <Loading />
        ) : news.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            ยังไม่มีข่าวที่พูดถึง{player.nameTh}ในช่วง 7 วัน ลองดู
            <Link href={`/team/${team.id}`} className="font-semibold text-pitch-ink underline">
              ข่าวของ {team.name}
            </Link>
          </p>
        ) : (
          <div className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {news.map((a) => (
              <ArticleCard
                key={a.id}
                a={a}
                now={now}
                read={readSet.has(a.id)}
                saved={savedSet.has(a.id)}
                onOpen={(x) => setReadIds((p) => (p.includes(x.id) ? p : [x.id, ...p].slice(0, 2000)))}
                onToggleSave={(x) => setSaved((p) => (p.some((s) => s.id === x.id) ? p.filter((s) => s.id !== x.id) : [x, ...p]))}
              />
            ))}
          </div>
        )}

        {teammates.length > 0 && (
          <>
            <h2 className="mb-3 mt-8 text-lg font-bold">นักเตะคนอื่นของ {team.name}</h2>
            <div className="flex flex-wrap gap-2">
              {teammates.map((p) => (
                <Link
                  key={p.id}
                  href={`/player/${p.id}`}
                  className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                >
                  {p.name}
                </Link>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
