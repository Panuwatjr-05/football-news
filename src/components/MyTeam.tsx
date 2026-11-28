"use client";

import Link from "next/link";
import { bkkDay, bkkTime, dayLabel, timeAgo } from "@/lib/format";
import { isLive, isUpcoming, useMatches, useNow, useTeamMatches } from "@/lib/stores";
import { TEAM_BY_ID, TEAMS, type Team } from "@/lib/teams";
import type { Article, Match } from "@/lib/types";
import { Cover } from "./ArticleCard";
import { countdown } from "./LiveBits";
import { Crest } from "./SidePanels";

const HOUR = 3_600_000;
const at = (m: Match) => new Date(m.utcDate).getTime();
const TEAM_BY_FD = new Map(TEAMS.map((t) => [t.fdId, t]));

type Focus = { kind: "live" | "result" | "next"; m: Match; next?: Match };

/**
 * What to show for a team right now. Driven by match data, not the clock:
 * a match in play wins; a result stays up for 20 h after the final whistle
 * (so it greets you in the morning) unless the next match is about to start.
 */
function pickFocus(matches: Match[], now: number): Focus | null {
  const live = matches.find(isLive);
  const next = matches.find((m) => isUpcoming(m) && at(m) > now - 3 * HOUR);
  const last = matches.findLast((m) => m.status === "FINISHED");
  if (live) return { kind: "live", m: live, next };
  const nextSoon = next && at(next) - now < 2 * HOUR;
  if (last && now - (at(last) + 2 * HOUR) < 20 * HOUR && !nextSoon) return { kind: "result", m: last, next };
  if (next) return { kind: "next", m: next };
  if (last) return { kind: "result", m: last };
  return null;
}

function opponentOf(m: Match, team: Team): Team | undefined {
  const opp = m.home.id === team.fdId ? m.away : m.home;
  return opp.id ? TEAM_BY_FD.get(opp.id) : undefined;
}

/** Stories about this match: both teams tagged, published from 2 h before kick-off. */
function storiesFor(items: Article[], team: Team, focus: Focus | null, now: number): Article[] {
  const mine = items.filter((a) => a.teams.includes(team.id));
  if (!focus) return mine.slice(0, 3);
  const opp = opponentOf(focus.m, team);
  const since = focus.kind === "next" ? now - 72 * HOUR : at(focus.m) - 2 * HOUR;
  const recent = mine.filter((a) => new Date(a.publishedAt).getTime() >= since);
  const aboutMatch = opp ? recent.filter((a) => a.teams.includes(opp.id)) : [];
  const picked = [...aboutMatch, ...recent.filter((a) => !aboutMatch.includes(a))];
  return (picked.length > 0 ? picked : mine).slice(0, 3);
}

/** League scores come from the page-wide poll (fresher); cup matches from the team feed. */
function useTeamFeed(id: string | null) {
  const team = useTeamMatches(id);
  const league = useMatches();
  if (!team || "error" in team) return team;
  if (!league || "error" in league) return team;
  const fresh = new Map(league.matches.map((m) => [m.id, m]));
  return { matches: team.matches.map((m) => fresh.get(m.id) ?? m) };
}

type Result = "W" | "D" | "L";
function resultFor(m: Match, fdId: number): Result | null {
  if (m.homeScore === null || m.awayScore === null) return null;
  const mine = m.home.id === fdId ? m.homeScore : m.awayScore;
  const theirs = m.home.id === fdId ? m.awayScore : m.homeScore;
  return mine > theirs ? "W" : mine < theirs ? "L" : "D";
}
const RESULT: Record<Result, { label: string; cls: string }> = {
  W: { label: "ชนะ", cls: "bg-pitch text-white" },
  D: { label: "เสมอ", cls: "bg-zinc-600 text-white" },
  L: { label: "แพ้", cls: "bg-red-600 text-white" },
};

const when = (m: Match) => `${dayLabel(bkkDay(m.utcDate))} ${bkkTime(m.utcDate)}`;

function Side({ t, ours }: { t: Match["home"]; ours: boolean }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      {t.crest ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.crest} alt="" className="h-11 w-11 object-contain sm:h-14 sm:w-14" />
      ) : (
        <span className="h-11 w-11 sm:h-14 sm:w-14" />
      )}
      <span className={`line-clamp-2 text-sm sm:text-base ${ours ? "font-bold" : "text-zinc-600 dark:text-zinc-400"}`}>{t.name}</span>
    </div>
  );
}

function Scoreboard({ focus, team, now }: { focus: Focus; team: Team; now: number }) {
  const { m, kind } = focus;
  const r = kind === "result" ? resultFor(m, team.fdId) : null;
  return (
    <Link
      href={`/match/${m.id}`}
      aria-label={`รายละเอียดนัด ${m.home.name} พบ ${m.away.name}`}
      className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 pt-1 pb-3 hover:bg-zinc-50 sm:px-5 sm:pb-4 dark:hover:bg-zinc-800/40"
    >
      <Side t={m.home} ours={m.home.id === team.fdId} />
      <div className="flex flex-col items-center gap-1.5">
        {kind === "next" ? (
          <>
            <span className="text-3xl font-bold tabular-nums sm:text-4xl">{bkkTime(m.utcDate)}</span>
            <span className="text-sm text-zinc-600 dark:text-zinc-400">{dayLabel(bkkDay(m.utcDate))}</span>
            <span className="rounded-full bg-pitch/10 px-2.5 text-xs font-semibold text-pitch-ink">
              {countdown(at(m) - now)}
            </span>
          </>
        ) : (
          <>
            <span className="text-4xl font-bold tabular-nums tracking-tight sm:text-5xl" aria-live={kind === "live" ? "polite" : undefined}>
              {m.homeScore ?? 0}
              <span className="mx-1 font-normal text-zinc-400">–</span>
              {m.awayScore ?? 0}
            </span>
            {kind === "live" ? (
              <span className="flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400" role="status">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                {m.status === "PAUSED" ? "พักครึ่ง" : "LIVE"}
              </span>
            ) : r ? (
              <span className={`rounded-full px-2.5 text-xs font-bold ${RESULT[r].cls}`}>{RESULT[r].label}</span>
            ) : null}
          </>
        )}
      </div>
      <Side t={m.away} ours={m.away.id === team.fdId} />
    </Link>
  );
}

function Stories({ items, now, onOpen, title }: { items: Article[]; now: number; onOpen: (a: Article) => void; title: string }) {
  if (items.length === 0) return null;
  return (
    <div className="border-t border-zinc-100 dark:border-zinc-800">
      <h3 className="px-4 pt-3 text-xs font-semibold text-zinc-500 sm:px-5 dark:text-zinc-400">{title}</h3>
      <ul>
        {items.map((a, i) => (
          <li key={a.id} lang={a.lang} className={i === 2 ? "hidden sm:block" : ""}>
            <a
              href={a.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onOpen(a)}
              onAuxClick={() => onOpen(a)}
              className="group flex items-center gap-3 px-4 py-2 hover:bg-zinc-50 sm:px-5 dark:hover:bg-zinc-800/60"
            >
              <span className="aspect-[16/10] w-24 shrink-0 overflow-hidden rounded-lg bg-zinc-100 sm:w-28 dark:bg-zinc-800">
                <Cover a={a} compact />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[15px] font-medium leading-[1.4] text-pretty th:leading-[1.55]">{a.title}</span>
                <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">
                  {a.source} · {timeAgo(a.publishedAt, now)}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OtherTeam({ team, now }: { team: Team; now: number }) {
  const feed = useTeamFeed(team.id);
  const focus = feed && !("error" in feed) ? pickFocus(feed.matches, now) : null;
  if (!focus) return null;
  const { m } = focus;
  return (
    <Link href={`/team/${team.id}`} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-zinc-50 sm:px-5 dark:hover:bg-zinc-800/60">
      <span className="font-semibold">{team.name}</span>
      <span className="ml-auto truncate text-zinc-600 tabular-nums dark:text-zinc-400">
        {focus.kind === "next" ? `${m.home.name} – ${m.away.name} · ${when(m)}` : `${m.home.name} ${m.homeScore ?? 0}–${m.awayScore ?? 0} ${m.away.name}`}
      </span>
      {focus.kind === "live" && <span className="shrink-0 text-xs font-bold text-red-600 dark:text-red-400">LIVE</span>}
    </Link>
  );
}

/** The top of the home page: what just happened, or is happening, or comes next for your team. */
export default function MyTeam({
  favorites,
  items,
  onOpen,
  onPickTeam,
}: {
  favorites: string[];
  items: Article[];
  onOpen: (a: Article) => void;
  onPickTeam: () => void;
}) {
  const now = useNow();
  const teams = favorites.map((id) => TEAM_BY_ID[id]).filter(Boolean).slice(0, 3);
  // A fixed number of hooks: one feed per favorite, up to three.
  const feeds = [useTeamFeed(teams[0]?.id ?? null), useTeamFeed(teams[1]?.id ?? null), useTeamFeed(teams[2]?.id ?? null)];

  if (teams.length === 0) {
    return (
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm dark:border-zinc-800 dark:bg-zinc-900">
        <span className="text-zinc-600 dark:text-zinc-400">เลือกทีมโปรด แล้วผลบอลกับข่าวของทีมคุณจะขึ้นเป็นอย่างแรก</span>
        <button onClick={onPickTeam} className="ml-auto rounded-full bg-pitch px-3.5 py-1.5 font-semibold text-white hover:brightness-110">
          เลือกทีม
        </button>
      </div>
    );
  }

  // The team with the most pressing story leads: live, then a fresh result, then the nearest kick-off.
  const rank = { live: 0, result: 1, next: 2 } as const;
  const rows = teams.map((team, i) => {
    const feed = feeds[i];
    return { team, feed, focus: feed && !("error" in feed) ? pickFocus(feed.matches, now) : null };
  });
  const lead = [...rows].sort((a, b) => {
    const ra = a.focus ? rank[a.focus.kind] : 3;
    const rb = b.focus ? rank[b.focus.kind] : 3;
    if (ra !== rb) return ra - rb;
    if (a.focus?.kind === "next" && b.focus?.kind === "next") return at(a.focus.m) - at(b.focus.m);
    return 0;
  })[0];
  const { team, feed, focus } = lead;
  const others = rows.filter((r) => r !== lead).map((r) => r.team);

  const loading = feed === null;
  const stories = storiesFor(items, team, focus, now);
  const status = !focus
    ? null
    : focus.kind === "live"
      ? focus.m.competition
      : focus.kind === "result"
        ? `${focus.m.competition} · จบเกม ${when(focus.m)}`
        : `${focus.m.competition} · นัดถัดไป`;
  const storiesTitle = !focus ? `ข่าวล่าสุดของ ${team.name}` : focus.kind === "next" ? "ก่อนเกม" : "ข่าวนัดนี้";

  return (
    <section
      aria-labelledby="my-team"
      className={`mb-4 overflow-hidden rounded-xl border bg-white dark:bg-zinc-900 ${
        focus?.kind === "live" ? "border-red-300 dark:border-red-900" : "border-zinc-200 dark:border-zinc-800"
      }`}
    >
      <div className="flex items-center gap-2 px-4 pt-3 pb-2 sm:px-5">
        <h2 id="my-team" className="font-bold">
          <Link href={`/team/${team.id}`} className="hover:text-pitch-ink">
            {team.name}
          </Link>
        </h2>
        {status && <span className="ml-auto truncate text-xs text-zinc-500 dark:text-zinc-400">{status}</span>}
      </div>

      {loading ? (
        <div className="mx-4 mb-4 h-24 animate-pulse rounded-lg bg-zinc-100 sm:mx-5 dark:bg-zinc-800" />
      ) : (
        focus && <Scoreboard focus={focus} team={team} now={now} />
      )}

      <Stories items={stories} now={now} onOpen={onOpen} title={storiesTitle} />

      {focus && focus.kind !== "next" && focus.next && (
        <Link
          href={`/team/${team.id}`}
          className="flex flex-wrap items-center gap-x-2 border-t border-zinc-100 px-4 py-2.5 text-sm hover:bg-zinc-50 sm:px-5 dark:border-zinc-800 dark:hover:bg-zinc-800/60"
        >
          <span className="text-zinc-500 dark:text-zinc-400">นัดถัดไป</span>
          <span className="font-medium">
            {focus.next.home.id === team.fdId ? focus.next.away.name : focus.next.home.name}
          </span>
          <span className="text-zinc-500 dark:text-zinc-400">{when(focus.next)}</span>
          <span className="ml-auto text-xs font-semibold text-pitch-ink">{countdown(at(focus.next) - now)}</span>
        </Link>
      )}

      {others.length > 0 && (
        <div className="divide-y divide-zinc-100 border-t border-zinc-100 dark:divide-zinc-800 dark:border-zinc-800">
          {others.map((t) => (
            <OtherTeam key={t.id} team={t} now={now} />
          ))}
        </div>
      )}
    </section>
  );
}

/** Phone only: last night's and today's other scores in one swipeable row. */
export function ResultsStrip({ exclude, onMore }: { exclude: string[]; onMore: () => void }) {
  const data = useMatches();
  const now = useNow();
  if (!data || "error" in data) return null;
  const today = bkkDay(new Date(now).toISOString());
  const yest = bkkDay(new Date(now - 24 * HOUR).toISOString());
  const favFd = new Set(exclude.map((id) => TEAM_BY_ID[id]?.fdId));
  const rows = data.matches
    .filter((m) => isLive(m) || m.status === "FINISHED")
    .filter((m) => [today, yest].includes(bkkDay(m.utcDate)))
    .filter((m) => !favFd.has(m.home.id ?? -1) && !favFd.has(m.away.id ?? -1))
    .sort((a, b) => Number(isLive(b)) - Number(isLive(a)) || b.utcDate.localeCompare(a.utcDate));
  if (rows.length === 0) return null;
  return (
    <div className="mb-4 lg:hidden">
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {rows.slice(0, 10).map((m) => (
          <Link
            key={m.id}
            href={`/match/${m.id}`}
            aria-label={`${m.home.name} ${m.homeScore ?? 0}–${m.awayScore ?? 0} ${m.away.name}`}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            <Crest src={m.home.crest} />
            <span className="font-semibold tabular-nums">
              {m.homeScore ?? 0}–{m.awayScore ?? 0}
            </span>
            <Crest src={m.away.crest} />
            {isLive(m) && <span className="font-bold text-red-600 dark:text-red-400">LIVE</span>}
          </Link>
        ))}
        <button onClick={onMore} className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold text-pitch-ink">
          ผลบอลทั้งหมด
        </button>
      </div>
    </div>
  );
}
