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

// Chart colours, checked for colour-blind separation on both light and dark cards.
const GOAL_CLS = "bg-[#0b7a45] dark:bg-[#1f9e5a]";
const ASSIST_CLS = "bg-[#2f6fd0] dark:bg-[#4a86e0]";
const muted = "text-zinc-500 dark:text-zinc-400";
const card = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";

function Tile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-zinc-50 px-4 py-3 dark:bg-zinc-800/60">
      <dt className={`text-xs ${muted}`}>{label}</dt>
      <dd className="mt-1.5 text-3xl font-black tabular-nums leading-none tracking-tight">
        {value}
        {sub && <span className={`ml-1 text-sm font-medium ${muted}`}>{sub}</span>}
      </dd>
    </div>
  );
}

function Legend() {
  return (
    <ul className={`flex gap-4 text-xs ${muted}`}>
      <li className="flex items-center gap-1.5">
        <span className={`h-2.5 w-2.5 rounded-sm ${GOAL_CLS}`} />
        ประตู
      </li>
      <li className="flex items-center gap-1.5">
        <span className={`h-2.5 w-2.5 rounded-sm ${ASSIST_CLS}`} />
        แอสซิสต์
      </li>
    </ul>
  );
}

/** Goals and assists per competition as stacked bars on one scale, so the competitions compare directly. */
function Involvement({ rows }: { rows: { title: string; row: ScorerRow }[] }) {
  const max = Math.max(...rows.map((r) => r.row.goals + r.row.assists), 1);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">มีส่วนร่วมกับประตู</h3>
        <Legend />
      </div>
      <ul className="space-y-3">
        {rows.map(({ title, row }) => {
          const ga = row.goals + row.assists;
          return (
            <li key={title}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate text-zinc-700 dark:text-zinc-300">{title}</span>
                <span className="shrink-0 tabular-nums">
                  <b>{ga}</b>{" "}
                  <span className={muted}>
                    ({row.goals} ประตู + {row.assists} แอสซิสต์)
                  </span>
                </span>
              </div>
              <div
                className="flex h-3 gap-0.5"
                style={{ width: `${Math.max((ga / max) * 100, 2)}%` }}
                title={`${title}: ${row.goals} ประตู, ${row.assists} แอสซิสต์`}
              >
                {row.goals > 0 && <span className={`rounded-l-sm ${GOAL_CLS} ${row.assists ? "" : "rounded-r-sm"}`} style={{ flexGrow: row.goals }} />}
                {row.assists > 0 && <span className={`rounded-r-sm ${ASSIST_CLS} ${row.goals ? "" : "rounded-l-sm"}`} style={{ flexGrow: row.assists }} />}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The league's top scorers as a bar chart, this player's bar picked out. */
function ScorerChart({ top, me, fdId, league }: { top: ScorerRow[]; me: ScorerRow | null; fdId: number; league: string }) {
  const outside = me !== null && !top.some((r) => r.player.id === fdId);
  const rows = outside ? [...top, me] : top;
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((r) => r.goals), 1);
  return (
    <section className={card}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-bold">ตารางดาวซัลโว{league}</h3>
        {me ? (
          <span className="text-sm text-zinc-600 dark:text-zinc-300">
            อันดับ <b className="text-lg tabular-nums text-zinc-900 dark:text-white">{me.rank}</b>
            {top[0] && top[0].goals > me.goals && <span className={muted}> · ตามอันดับ 1 อยู่ {top[0].goals - me.goals} ประตู</span>}
          </span>
        ) : (
          <span className={`text-sm ${muted}`}>ยังไม่ติดรายชื่อ</span>
        )}
      </div>
      <ol className="space-y-0.5">
        {rows.map((r, i) => {
          const mine = r.player.id === fdId;
          return (
            <li
              key={r.player.id}
              className={`grid grid-cols-[1.5rem_minmax(0,8.5rem)_1fr_1.75rem] items-center gap-2 rounded-lg px-2 py-1.5 text-sm sm:grid-cols-[1.75rem_minmax(0,12rem)_1fr_2rem] ${
                mine ? "bg-emerald-50 font-semibold dark:bg-emerald-950/40" : "hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
              } ${outside && i === rows.length - 1 ? "mt-2 border-t border-dashed border-zinc-200 dark:border-zinc-700" : ""}`}
              title={`${r.player.name} (${r.team.name}): ${r.goals} ประตู จาก ${r.played} นัด`}
            >
              <span className={`text-right tabular-nums ${muted}`}>{r.rank}</span>
              <span className="flex min-w-0 items-center gap-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.team.crest && <img src={r.team.crest} alt="" className="h-4 w-4 shrink-0 object-contain" />}
                <span className="truncate" lang="en">
                  {r.player.name}
                </span>
              </span>
              <span className="h-2.5" aria-hidden>
                <span
                  className={`block h-full rounded-r-sm ${mine ? GOAL_CLS : "bg-zinc-300 dark:bg-zinc-600"}`}
                  style={{ width: `${Math.max((r.goals / max) * 100, 2)}%` }}
                />
              </span>
              <span className="text-right font-bold tabular-nums">{r.goals}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Every number side by side, one row per competition. */
function CompetitionTable({ rows }: { rows: { title: string; row: ScorerRow | null }[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className={`border-b border-zinc-100 text-xs dark:border-zinc-800 ${muted}`}>
            <th scope="col" className="py-2 text-left font-medium">
              รายการ
            </th>
            {["ลงเล่น", "ประตู", "แอสซิสต์", "จุดโทษ", "ประตู/นัด"].map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-2 py-2 text-right font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ title, row }) => (
            <tr key={title} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800">
              <th scope="row" className="whitespace-nowrap py-2.5 text-left font-medium">
                {title}
              </th>
              {row ? (
                <>
                  <td className="px-2 text-right tabular-nums">{row.played}</td>
                  <td className="px-2 text-right font-bold tabular-nums">{row.goals}</td>
                  <td className="px-2 text-right tabular-nums">{row.assists}</td>
                  <td className="px-2 text-right tabular-nums">{row.penalties}</td>
                  <td className="px-2 text-right tabular-nums">{row.played ? (row.goals / row.played).toFixed(2) : "–"}</td>
                </>
              ) : (
                <td colSpan={5} className={`px-2 text-right text-xs ${muted}`}>
                  ยังไม่มีประตูหรือแอสซิสต์
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SeasonStats({ stats, league, fdId }: { stats: PlayerStats; league: "epl" | "laliga"; fdId: number }) {
  const comps = [
    { title: LEAGUE_TH[league], row: stats.league },
    { title: "แชมเปียนส์ลีก", row: stats.ucl },
  ];
  const withRows = comps.filter((c): c is { title: string; row: ScorerRow } => c.row !== null);
  const sum = (k: "goals" | "assists" | "played") => withRows.reduce((n, c) => n + c.row[k], 0);
  const played = sum("played");
  return (
    <div className="space-y-3">
      <section className={card}>
        {withRows.length === 0 ? (
          <p className={`text-sm ${muted}`}>ยังไม่ได้ยิงประตูหรือทำแอสซิสต์ในลีกและแชมเปียนส์ลีกฤดูกาลนี้</p>
        ) : (
          <>
            <p className={`mb-3 text-xs font-semibold ${muted}`}>รวมทุกรายการ</p>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Tile label="ประตู" value={sum("goals")} />
              <Tile label="แอสซิสต์" value={sum("assists")} />
              <Tile label="ลงเล่น" value={played} sub="นัด" />
              <Tile label="ยิง+จ่าย ต่อนัด" value={played ? ((sum("goals") + sum("assists")) / played).toFixed(2) : "–"} />
            </dl>
            <div className="mt-6">
              <Involvement rows={withRows} />
            </div>
          </>
        )}
        <div className="mt-5 border-t border-zinc-100 pt-1 dark:border-zinc-800">
          <CompetitionTable rows={comps} />
        </div>
      </section>
      <ScorerChart top={stats.leagueTop ?? []} me={stats.league} fdId={fdId} league={LEAGUE_TH[league]} />
      <p className={`text-xs ${muted}`}>
        จากรายชื่อผู้ทำประตูของ football-data.org อัปเดตทุก 10 นาที นักเตะที่ยังไม่มีประตูหรือแอสซิสต์จะยังไม่มีจำนวนนัดที่ลงเล่น
      </p>
    </div>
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
          <SeasonStats stats={stats} league={player.league} fdId={player.fdId} />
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
