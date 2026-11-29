"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { bkkDay, bkkTime, dayLabel } from "@/lib/format";
import { competitionTh, recordOf, RESULT_STYLE, RESULT_TH, resultFor, scoreFor, seasonLabel, type Result, type SeasonRecord } from "@/lib/season";
import { ageOn, PLAYERS, playerHref, POSITION_TH, type Player, type Position } from "@/lib/players";
import { isLive, isUpcoming, useNow, useStored } from "@/lib/stores";
import { TEAM_BY_ID } from "@/lib/teams";
import type { ApiError, Article, Match, NewsResponse, SquadMember, StandingRow } from "@/lib/types";
import ArticleCard, { LeagueChip } from "./ArticleCard";
import { Icon } from "./Icon";
import { countdown } from "./LiveBits";
import PageHeader, { HeaderLink } from "./PageHeader";
import { Crest, Err, Loading, NoKey, TeamName } from "./SidePanels";
import StandingsTable from "./StandingsTable";

type Tab = "results" | "fixtures" | "news";
const LEAGUE_TH = { epl: "พรีเมียร์ลีก", laliga: "ลาลีกา" };

/** One match from this team's point of view: opponent, venue, score and result. */
function SeasonRow({ m, fdId, now, showComp }: { m: Match; fdId: number; now: number; showComp: boolean }) {
  const home = m.home.id === fdId;
  const opp = home ? m.away : m.home;
  const r = resultFor(m, fdId);
  const s = scoreFor(m, fdId);
  const live = isLive(m);
  const meta = [home ? "เหย้า" : "เยือน", showComp && competitionTh(m.competition), m.matchday && `นัดที่ ${m.matchday}`].filter(Boolean);
  return (
    <li className={`relative flex items-center gap-3 px-3 py-3 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/60 ${live ? "bg-red-50/60 dark:bg-red-950/20" : ""}`}>
      <Link href={`/match/${m.id}`} className="absolute inset-0" aria-label={`รายละเอียดนัด ${m.home.name} พบ ${m.away.name}`} />
      <div className="w-16 shrink-0 text-xs leading-snug text-zinc-500 dark:text-zinc-400">
        <div>{dayLabel(bkkDay(m.utcDate))}</div>
        {m.status !== "FINISHED" && <div>{bkkTime(m.utcDate)}</div>}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <Crest src={opp.crest} />
          <TeamName t={opp} className="relative font-medium" />
        </div>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{meta.join(" · ")}</p>
      </div>
      {r && s ? (
        <>
          <span className="shrink-0 font-semibold tabular-nums">
            {s[0]}–{s[1]}
          </span>
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${RESULT_STYLE[r]}`}>
            <span aria-hidden>{r}</span>
            <span className="sr-only">{RESULT_TH[r]}</span>
          </span>
        </>
      ) : live ? (
        <span className="shrink-0 text-right">
          <span className="block font-semibold tabular-nums text-red-600">
            {s ? `${s[0]}–${s[1]}` : "0–0"}
          </span>
          <span className="text-xs font-bold text-red-600">LIVE</span>
        </span>
      ) : isUpcoming(m) ? (
        <span className="shrink-0 text-xs font-semibold text-pitch-ink">{countdown(new Date(m.utcDate).getTime() - now)}</span>
      ) : (
        <span className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">{m.status === "POSTPONED" ? "เลื่อน" : "—"}</span>
      )}
    </li>
  );
}

/** Season record for the chosen competition: W-D-L as a split bar, then goals. */
function RecordSummary({ rec, label }: { rec: SeasonRecord; label: string }) {
  const parts: { r: Result; n: number }[] = [
    { r: "W", n: rec.won },
    { r: "D", n: rec.draw },
    { r: "L", n: rec.lost },
  ];
  const diff = rec.goalsFor - rec.goalsAgainst;
  return (
    <div className="mb-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-baseline gap-2">
        <h3 className="font-semibold">{label}</h3>
        <span className="text-sm text-zinc-500 dark:text-zinc-400">{rec.played} นัด</span>
      </div>
      <div className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {parts
          .filter((p) => p.n > 0)
          .map((p) => (
            <span key={p.r} className={RESULT_STYLE[p.r]} style={{ flexGrow: p.n }} />
          ))}
      </div>
      <dl className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-2 text-sm">
        {parts.map((p) => (
          <div key={p.r} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full ${RESULT_STYLE[p.r]}`} aria-hidden />
            <dt className="text-zinc-600 dark:text-zinc-300">{RESULT_TH[p.r]}</dt>
            <dd className="font-bold tabular-nums">{p.n}</dd>
          </div>
        ))}
        <div className="flex items-center gap-1.5 sm:ml-auto">
          <dt className="text-zinc-600 dark:text-zinc-300">ยิงได้-เสีย</dt>
          <dd className="font-bold tabular-nums">
            {rec.goalsFor}-{rec.goalsAgainst}
            <span className={`ml-1.5 text-xs font-semibold ${diff > 0 ? "text-pitch-ink" : diff < 0 ? "text-red-600 dark:text-red-400" : "text-zinc-500"}`}>
              ({diff > 0 ? `+${diff}` : diff})
            </span>
          </dd>
        </div>
      </dl>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold tabular-nums leading-tight">
        {value}
        {sub && <span className="ml-1 text-xs font-normal text-zinc-500 dark:text-zinc-400">{sub}</span>}
      </dd>
    </div>
  );
}

const chip =
  "inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-3 py-1 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";

/**
 * The whole first-team squad, one row per position group, each player linking to
 * their page. Until it loads (or if it can't), the well-known players stand in.
 */
function Squad({ squad, stars }: { squad: SquadMember[] | null | "error"; stars: Player[] }) {
  const starIds = new Set(stars.map((p) => p.fdId));
  if (!Array.isArray(squad)) {
    if (stars.length === 0 && squad === "error") return null;
    return (
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
        <span className="text-sm text-zinc-600 dark:text-zinc-300">{squad === null ? "กำลังโหลดรายชื่อนักเตะ…" : "นักเตะดัง"}</span>
        {stars.map((p) => (
          <Link key={p.id} href={`/player/${p.id}`} className={chip} lang="en">
            <Icon name="user" className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            {p.name}
          </Link>
        ))}
      </div>
    );
  }
  const groups = (["GK", "DF", "MF", "FW"] as Position[])
    .map((pos) => ({ pos, members: squad.filter((m) => m.pos === pos) }))
    .filter((g) => g.members.length > 0);
  return (
    <details className="group/squad mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
      <summary className="-mx-2 flex cursor-pointer list-none items-center gap-3 rounded-lg px-2 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 [&::-webkit-details-marker]:hidden">
        <Icon name="user" className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
        <span className="font-semibold">ทีมชุดใหญ่</span>
        <span className="text-sm text-zinc-500 dark:text-zinc-400">{squad.length} คน</span>
        <span className="hidden items-center gap-1.5 sm:flex" aria-hidden>
          {groups.map((g) => (
            <span key={g.pos} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {POSITION_TH[g.pos]} {g.members.length}
            </span>
          ))}
        </span>
        <span className="ml-auto flex items-center gap-1 text-sm font-medium text-pitch-ink">
          <span className="group-open/squad:hidden">ดูรายชื่อ</span>
          <span className="hidden group-open/squad:inline">ซ่อน</span>
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 transition-transform group-open/squad:rotate-180" aria-hidden>
            <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clipRule="evenodd" />
          </svg>
        </span>
      </summary>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map((g) => (
          <section key={g.pos} className="rounded-xl border border-zinc-200 dark:border-zinc-800" aria-label={POSITION_TH[g.pos]}>
            <h3 className="flex items-baseline justify-between border-b border-zinc-100 px-3 py-2 text-sm font-semibold dark:border-zinc-800">
              {POSITION_TH[g.pos]}
              <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">{g.members.length} คน</span>
            </h3>
            <ul className="p-1">
              {g.members.map((m) => {
                const star = starIds.has(m.id);
                const meta = [m.dateOfBirth && `${ageOn(m.dateOfBirth)} ปี`, m.nationality].filter(Boolean).join(" · ");
                return (
                  <li key={m.id}>
                    <Link
                      href={playerHref(m.id)}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      title={m.role ?? undefined}
                    >
                      {m.shirtNumber != null && (
                        <span className="w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">{m.shirtNumber}</span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1 text-sm font-medium" lang="en">
                          <span className="truncate">{m.name}</span>
                          {star && (
                            <>
                              <Icon name="star" filled className="h-3 w-3 shrink-0 text-amber-500" />
                              <span className="sr-only">นักเตะดัง</span>
                            </>
                          )}
                        </span>
                        {meta && <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">{meta}</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </details>
  );
}

export default function TeamPage({ id }: { id: string }) {
  const team = TEAM_BY_ID[id];
  const now = useNow();
  const [matches, setMatches] = useState<Match[] | ApiError | null>(null);
  const [table, setTable] = useState<StandingRow[] | ApiError | null>(null);
  const [news, setNews] = useState<Article[] | null>(null);
  const [favorites, setFavorites] = useStored<string[]>("favorites", []);
  const [readIds, setReadIds] = useStored<string[]>("read", []);
  const [saved, setSaved] = useStored<Article[]>("saved", []);
  const [tab, setTab] = useState<Tab>("results");
  const [comp, setComp] = useState<string>("all");

  const [squad, setSquad] = useState<SquadMember[] | null | "error">(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    fetch(`/api/team/${id}/squad`)
      .then((r) => r.json())
      .then((d) => setSquad(Array.isArray(d.squad) && d.squad.length > 0 ? d.squad : "error"))
      .catch(() => setSquad("error"));
  }, [id]);
  useEffect(() => {
    fetch(`/api/team/${id}`)
      .then((r) => r.json())
      .then((d) => setMatches("error" in d ? d : d.matches))
      .catch(() => setMatches({ error: "upstream" }));
    fetch(`/api/standings?league=${team.league}`)
      .then((r) => r.json())
      .then((d) => setTable("error" in d ? d : d.table))
      .catch(() => setTable({ error: "upstream" }));
  }, [id, team.league, attempt]);
  useEffect(() => {
    fetch("/api/news")
      .then((r) => r.json())
      .then((d: NewsResponse) => setNews(d.items.filter((a) => a.teams.includes(id))))
      .catch(() => setNews([]));
  }, [id]);

  const fav = favorites.includes(id);
  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const savedSet = useMemo(() => new Set(saved.map((a) => a.id)), [saved]);

  const list = useMemo(() => (Array.isArray(matches) ? matches : []), [matches]);
  const crest = list.flatMap((m) => [m.home, m.away]).find((t) => t.id === team.fdId)?.crest;
  const played = list.filter((m) => m.status === "FINISHED");
  const ahead = list.filter((m) => isLive(m) || isUpcoming(m) || m.status === "POSTPONED");
  const form = played
    .slice(-5)
    .map((m) => resultFor(m, team.fdId))
    .filter((r): r is Result => !!r);
  const comps = [...new Set(list.map((m) => m.competition))];
  const inComp = (m: Match) => comp === "all" || m.competition === comp;
  const results = played.filter(inComp).reverse();
  const fixtures = ahead.filter(inComp);
  const rec = recordOf(results, team.fdId);

  const rows = Array.isArray(table) ? table : [];
  const mine = rows.find((r) => r.team.id === team.fdId);
  // Two places either side of the team, kept inside the table.
  const start = mine ? Math.max(0, Math.min(mine.position - 3, rows.length - 5)) : 0;
  const nearby = rows.slice(start, start + 5);
  // Without a table, fall back to counting the league matches we have.
  const leagueRec = recordOf(
    played.filter((m) => m.league === team.league),
    team.fdId,
  );
  const stats = mine ?? { ...leagueRec, points: leagueRec.won * 3 + leagueRec.draw, position: 0 };
  const season = seasonLabel(list);
  const stars = PLAYERS.filter((p) => p.team === id);

  const tabs: { id: Tab; label: string; count: number | null }[] = [
    { id: "results", label: "ผลการแข่งขัน", count: matches ? results.length : null },
    { id: "fixtures", label: "โปรแกรม", count: matches ? fixtures.length : null },
    { id: "news", label: "ข่าว", count: news ? news.length : null },
  ];

  return (
    <div className="min-h-screen">
      <PageHeader>
        <HeaderLink href={`/table?league=${team.league}`}>
          <Icon name="trophy" />
          ตารางคะแนน
        </HeaderLink>
      </PageHeader>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {/* team header */}
        <section className="mb-6 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900" aria-labelledby="team-name">
          <div className="flex flex-wrap items-center gap-4">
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
              <h1 id="team-name" className="text-2xl font-bold text-balance break-words">
                {team.name}
              </h1>
              {form.length > 0 && (
                <div className="mt-1.5 flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
                  ฟอร์ม {form.length} นัดล่าสุด
                  {form.map((r, i) => (
                    <span key={i} className={`flex h-5 w-5 items-center justify-center rounded text-xs font-bold ${RESULT_STYLE[r]}`} title={RESULT_TH[r]}>
                      {r}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={() => setFavorites(fav ? favorites.filter((f) => f !== id) : [...favorites, id])}
              aria-pressed={fav}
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

          {stats.played > 0 && (
            <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
              <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-300">
                {LEAGUE_TH[team.league]}
                {season && ` ฤดูกาล ${season}`}
              </p>
              <dl className="grid grid-cols-3 gap-x-4 gap-y-3 sm:grid-cols-6">
                {stats.position > 0 && <Stat label="อันดับ" value={stats.position} sub={`จาก ${rows.length}`} />}
                <Stat label="แต้ม" value={stats.points} />
                <Stat label="แข่ง" value={stats.played} sub="นัด" />
                <Stat label="ชนะ-เสมอ-แพ้" value={`${stats.won}-${stats.draw}-${stats.lost}`} />
                <Stat label="ยิงได้-เสีย" value={`${stats.goalsFor}-${stats.goalsAgainst}`} />
                <Stat
                  label="ผลต่างประตู"
                  value={stats.goalsFor - stats.goalsAgainst > 0 ? `+${stats.goalsFor - stats.goalsAgainst}` : stats.goalsFor - stats.goalsAgainst}
                />
              </dl>
            </div>
          )}

          <Squad squad={squad} stars={stars} />

        </section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* league table around this team: above the match list on phones, beside it on desktop */}
          <aside className="space-y-3 lg:col-start-2 lg:row-start-1" aria-labelledby="near-heading">
            <div className="flex items-baseline">
              <h2 id="near-heading" className="font-bold">
                ตารางคะแนน
              </h2>
              <Link href={`/table?league=${team.league}`} className="ml-auto text-sm font-medium text-pitch-ink hover:underline">
                ดูทั้งตาราง
              </Link>
            </div>
            {table && !Array.isArray(table) ? (
              table.error === "no_key" ? <NoKey /> : <Err msg={table.message} onRetry={() => (setTable(null), setAttempt((n) => n + 1))} />
            ) : !table ? (
              <Loading />
            ) : (
              <div className="rounded-xl border border-zinc-200 bg-white px-3 dark:border-zinc-800 dark:bg-zinc-900">
                <StandingsTable rows={nearby} compact highlight={team.fdId} size={rows.length} />
              </div>
            )}
          </aside>

          <section className="min-w-0 lg:col-start-1 lg:row-start-1" aria-label="แมตช์และข่าวของทีม">
            <div className="mb-3 flex gap-1 border-b border-zinc-200 dark:border-zinc-800" role="group" aria-label="เลือกหัวข้อ">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  aria-pressed={tab === t.id}
                  className={`-mb-px border-b-2 px-3 pb-2 text-sm font-semibold ${
                    tab === t.id ? "border-pitch-ink text-pitch-ink" : "border-transparent text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                  }`}
                >
                  {t.label}
                  {t.count !== null && <span className="ml-1.5 text-xs font-normal opacity-70">{t.count}</span>}
                </button>
              ))}
            </div>

            {tab !== "news" && comps.length > 1 && (
              <div className="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto" role="group" aria-label="รายการแข่งขัน">
                {["all", ...comps].map((c) => (
                  <button
                    key={c}
                    onClick={() => setComp(c)}
                    aria-pressed={comp === c}
                    className={`shrink-0 rounded-full border px-3 py-1 text-sm ${
                      comp === c
                        ? "border-zinc-900 bg-zinc-900 font-medium text-white dark:border-white dark:bg-white dark:text-zinc-900"
                        : "border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {c === "all" ? "ทุกรายการ" : competitionTh(c)}
                  </button>
                ))}
              </div>
            )}

            {tab === "news" ? (
              !news ? (
                <Loading />
              ) : news.length === 0 ? (
                <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                  ยังไม่มีข่าวของทีมนี้ในช่วง 7 วัน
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
              )
            ) : matches && !Array.isArray(matches) ? (
              matches.error === "no_key" ? <NoKey /> : <Err msg={matches.message} onRetry={() => (setMatches(null), setAttempt((n) => n + 1))} />
            ) : !matches ? (
              <Loading />
            ) : (
              <>
                {tab === "results" && rec.played > 0 && (
                  <RecordSummary
                    rec={rec}
                    label={comp !== "all" ? competitionTh(comp) : comps.length === 1 ? competitionTh(comps[0]) : "ทุกรายการ"}
                  />
                )}
                {(tab === "results" ? results : fixtures).length === 0 ? (
                  <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
                    {tab === "results" ? "ยังไม่ได้ลงแข่งในฤดูกาลนี้" : "ยังไม่มีโปรแกรมที่ประกาศแล้ว"}
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                    {(tab === "results" ? results : fixtures).map((m) => (
                      <SeasonRow key={m.id} m={m} fdId={team.fdId} now={now} showComp={comp === "all" && comps.length > 1} />
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
