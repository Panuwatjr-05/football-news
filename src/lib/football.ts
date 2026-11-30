import "server-only";
import { cacheTimes, readCache, writeCache } from "./db";
import { PLAYERS } from "./players";
import { TEAMS } from "./teams";
import type { Position } from "./players";
import type { League, Match, PersonInfo, ScorerRow, SquadMember, StandingRow } from "./types";

// Free tier of https://www.football-data.org — 10 requests/minute.
// PL = Premier League, PD = Primera División (La Liga).
const BASE = "https://api.football-data.org/v4";
const CODES: Record<League, string> = { epl: "PL", laliga: "PD" };
const LEAGUE_BY_CODE: Record<string, League> = { PL: "epl", PD: "laliga" };

export class NoKeyError extends Error {}

const cache = new Map<string, { data: unknown; ts: number }>();
const inflight = new Map<string, Promise<unknown>>();

/**
 * GET from football-data.org with three layers: this instance's memory, the shared
 * Postgres cache (so all Vercel instances share one quota), then the API itself.
 * When the API refuses (e.g. 429 rate limit), the newest copy we have is served instead.
 */
async function fd<T>(path: string, ttlMs: number): Promise<T> {
  const key = process.env.FOOTBALL_DATA_API_KEY;
  if (!key) throw new NoKeyError("FOOTBALL_DATA_API_KEY is not set");

  const mem = cache.get(path);
  if (mem && Date.now() - mem.ts < ttlMs) return mem.data as T;

  const running = inflight.get(path);
  if (running) return running as Promise<T>;

  const job = (async () => {
    const shared = await readCache<T>(`fd:${path}`);
    if (shared && Date.now() - shared.ts < ttlMs) {
      cache.set(path, shared);
      return shared.data;
    }
    const stale = [mem, shared].filter(Boolean).sort((a, b) => b!.ts - a!.ts)[0] as { data: T; ts: number } | undefined;
    const get = () =>
      fetch(BASE + path, { headers: { "X-Auth-Token": key }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    let res: Response;
    try {
      res = await get();
      // Over the 10-a-minute limit with nothing saved to show: wait for the counter
      // to reset (the API says how long) and try once more, rather than fail.
      if (res.status === 429 && !stale) {
        const wait = Number(res.headers.get("x-requestcounter-reset")) || 15;
        if (wait <= 25) {
          await new Promise((r) => setTimeout(r, (wait + 1) * 1000));
          res = await get();
        }
      }
    } catch (e) {
      if (stale) return stale.data;
      throw e;
    }
    if (!res.ok) {
      if (stale) return stale.data;
      throw new Error(`football-data.org responded ${res.status}`);
    }
    const data = (await res.json()) as T;
    cache.set(path, { data, ts: Date.now() });
    await writeCache(`fd:${path}`, data);
    return data;
  })().finally(() => inflight.delete(path));

  inflight.set(path, job);
  return job;
}

/** YYYY-MM-DD in Bangkok time, offset by `days`. */
function bkkDate(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(d);
}

interface FdTeam { id?: number; shortName?: string; name?: string; crest?: string }
interface FdMatch {
  id: number;
  utcDate: string;
  status: string;
  matchday: number | null;
  competition: { code: string; name: string };
  homeTeam: FdTeam;
  awayTeam: FdTeam;
  score: { fullTime: { home: number | null; away: number | null } };
}

const team = (t: FdTeam) => ({ id: t.id, name: t.shortName || t.name || "TBD", crest: t.crest });

const toMatch = (m: FdMatch): Match => ({
  id: m.id,
  league: LEAGUE_BY_CODE[m.competition.code] ?? null,
  competition: m.competition.name,
  utcDate: m.utcDate,
  status: m.status,
  home: team(m.homeTeam),
  away: team(m.awayTeam),
  homeScore: m.score.fullTime.home,
  awayScore: m.score.fullTime.away,
  matchday: m.matchday ?? null,
});

export async function getMatches(): Promise<Match[]> {
  // Yesterday → 9 days ahead (the API allows a 10-day window). The scores panel
  // shows yesterday–tomorrow; the rest feeds the "next match" countdowns.
  const path = `/matches?competitions=PL,PD&dateFrom=${bkkDate(-1)}&dateTo=${bkkDate(9)}`;
  const data = await fd<{ matches: FdMatch[] }>(path, 60_000);
  return data.matches
    .filter((m) => LEAGUE_BY_CODE[m.competition.code])
    .map(toMatch)
    .sort((a, b) => a.utcDate.localeCompare(b.utcDate));
}

/** One match by its football-data.org id. Finished matches change rarely, so cache them longer. */
export async function getMatch(id: number): Promise<Match> {
  // Most matches people open are in the fixtures list we already have.
  const listed = await getMatches()
    .then((ms) => ms.find((m) => m.id === id))
    .catch(() => undefined);
  if (listed) return listed;
  const m = await fd<FdMatch>(`/matches/${id}`, 60_000);
  // Finished matches don't change; keep them for a day.
  if (m.status === "FINISHED") cache.set(`/matches/${id}`, { data: m, ts: Date.now() + 23 * 3_600_000 });
  return toMatch(m);
}

/** Year the current European season started in (seasons run August–May). */
export function seasonYear(): number {
  const [y, m] = bkkDate(0).split("-").map(Number);
  return m >= 7 ? y : y - 1;
}

/**
 * Every match of a team's current season, in every competition the API covers
 * (league plus Champions League). Before a new season's fixtures are published
 * it falls back to the season that just ended.
 */
export async function getTeamMatches(fdId: number): Promise<Match[]> {
  const year = seasonYear();
  const matches = await teamSeason(fdId, year);
  return (matches.length > 0 ? matches : await teamSeason(fdId, year - 1))
    .map(toMatch)
    .sort((a, b) => a.utcDate.localeCompare(b.utcDate));
}

async function teamSeason(fdId: number, year: number): Promise<FdMatch[]> {
  const path = `/teams/${fdId}/matches?season=${year}`;
  // Refresh every minute around a match (from 30 min before kick-off until 3 h after,
  // which covers extra time and penalties in cup ties). Otherwise every 10 minutes.
  const hit = cache.get(path)?.data as { matches: FdMatch[] } | undefined;
  const now = Date.now();
  const busy = hit?.matches.some((m) => {
    const t = new Date(m.utcDate).getTime();
    return now > t - 30 * 60_000 && now < t + 3 * 3_600_000;
  });
  const data = await fd<{ matches: FdMatch[] }>(path, busy ? 60_000 : 10 * 60_000);
  return data.matches;
}

interface FdStandings {
  standings: {
    type: string;
    table: {
      position: number;
      team: FdTeam;
      playedGames: number;
      won: number;
      draw: number;
      lost: number;
      goalsFor: number;
      goalsAgainst: number;
      goalDifference: number;
      points: number;
    }[];
  }[];
}

export async function getStandings(league: League): Promise<StandingRow[]> {
  const data = await fd<FdStandings>(`/competitions/${CODES[league]}/standings`, 10 * 60_000);
  const total = data.standings.find((s) => s.type === "TOTAL") ?? data.standings[0];
  return (total?.table ?? []).map((r) => ({
    position: r.position,
    team: team(r.team),
    played: r.playedGames,
    won: r.won,
    draw: r.draw,
    lost: r.lost,
    goalsFor: r.goalsFor,
    goalsAgainst: r.goalsAgainst,
    goalDifference: r.goalDifference,
    points: r.points,
  }));
}

interface FdScorers {
  scorers: {
    player: { id: number; name: string; nationality?: string };
    team: FdTeam;
    playedMatches: number | null;
    goals: number | null;
    assists: number | null;
    penalties: number | null;
  }[];
}

/**
 * Season top scorers of a competition (PL, PD or CL), ranked by goals with ties
 * sharing a rank. The free API leaves assists/penalties empty when there are none.
 */
export async function getScorers(code: "PL" | "PD" | "CL"): Promise<ScorerRow[]> {
  const data = await fd<FdScorers>(`/competitions/${code}/scorers?limit=100`, 10 * 60_000);
  let rank = 0;
  let prev = -1;
  return data.scorers.map((s, i) => {
    const goals = s.goals ?? 0;
    if (goals !== prev) {
      rank = i + 1;
      prev = goals;
    }
    return {
      rank,
      player: { id: s.player.id, name: s.player.name, nationality: s.player.nationality },
      team: team(s.team),
      played: s.playedMatches ?? 0,
      goals,
      assists: s.assists ?? 0,
      penalties: s.penalties ?? 0,
    };
  });
}

interface FdPerson {
  id: number;
  name: string;
  dateOfBirth?: string;
  nationality?: string;
  shirtNumber?: number | null;
  position?: string | null;
  section?: string | null;
  currentTeam?: { id?: number; name?: string; shortName?: string } | null;
}

/**
 * Our four position groups from football-data.org's wording, which is either the
 * broad group ("Defence", "Offence") or the exact role ("Centre-Back", "Left Winger").
 */
export function positionGroup(raw: string | null | undefined): Position | null {
  const s = (raw ?? "").toLowerCase();
  if (!s) return null;
  if (s.includes("goal") || s === "keeper") return "GK";
  // Midfield first: "Defensive Midfield" is a midfielder.
  if (s.includes("midfield")) return "MF";
  if (s.includes("back") || s.includes("defen")) return "DF";
  if (s.includes("offence") || s.includes("attack") || s.includes("forward") || s.includes("striker") || s.includes("wing")) return "FW";
  return null;
}

/** Profile of a player; it rarely changes, so it is kept for a day. */
export async function getPerson(fdId: number): Promise<PersonInfo> {
  const p = await fd<FdPerson>(`/persons/${fdId}`, 24 * 3_600_000);
  return { id: p.id, name: p.name, dateOfBirth: p.dateOfBirth, nationality: p.nationality, shirtNumber: p.shirtNumber ?? null };
}

/** A player's current club and position group, from the same cached profile. */
export async function getPersonClub(fdId: number): Promise<{ name: string; teamFdId: number | null; teamName: string; pos: Position | null }> {
  const p = await fd<FdPerson>(`/persons/${fdId}`, 24 * 3_600_000);
  const t = p.currentTeam;
  return {
    name: p.name,
    teamFdId: t?.id ?? null,
    teamName: t?.shortName || t?.name || "",
    pos: positionGroup(p.position) ?? positionGroup(p.section),
  };
}

interface FdTeamDetail {
  squad?: { id: number; name: string; position?: string | null; dateOfBirth?: string | null; nationality?: string | null; shirtNumber?: number | null }[];
}

const POS_ORDER: Record<Position, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };

/** A club's first-team squad, goalkeepers first. Squads change only in transfer windows, so keep it a day. */
export async function getSquad(teamFdId: number): Promise<SquadMember[]> {
  const data = await fd<FdTeamDetail>(`/teams/${teamFdId}`, 24 * 3_600_000);
  return (data.squad ?? [])
    .map((m) => ({
      id: m.id,
      name: m.name,
      pos: positionGroup(m.position) ?? "MF",
      role: m.position ?? null,
      dateOfBirth: m.dateOfBirth ?? null,
      nationality: m.nationality ?? null,
      shirtNumber: m.shirtNumber ?? null,
    }))
    .sort((a, b) => POS_ORDER[a.pos] - POS_ORDER[b.pos] || (a.shirtNumber ?? 999) - (b.shirtNumber ?? 999) || a.name.localeCompare(b.name));
}

// ---------- cache warm-up ----------

/**
 * Refresh the shared cache a few entries at a time, called by the scheduled job.
 * Every team and player page then always has a saved copy to fall back on, so a
 * burst of visitors past the 10-a-minute limit never sees an error. Entries never
 * fetched come first, then the oldest.
 */
export async function warmCache(budget = 6): Promise<{ refreshed: string[]; failed: string[] }> {
  const year = seasonYear();
  const TEN_MIN = 10 * 60_000;
  const jobs: { key: string; ttl: number; run: () => Promise<unknown> }[] = [
    { key: `/competitions/PL/standings`, ttl: TEN_MIN, run: () => getStandings("epl") },
    { key: `/competitions/PD/standings`, ttl: TEN_MIN, run: () => getStandings("laliga") },
    ...(["PL", "PD", "CL"] as const).map((c) => ({ key: `/competitions/${c}/scorers?limit=100`, ttl: TEN_MIN, run: () => getScorers(c) })),
    ...TEAMS.map((t) => ({ key: `/teams/${t.fdId}/matches?season=${year}`, ttl: TEN_MIN, run: () => teamSeason(t.fdId, year) })),
    ...TEAMS.map((t) => ({ key: `/teams/${t.fdId}`, ttl: 24 * 3_600_000, run: () => getSquad(t.fdId) })),
    ...PLAYERS.map((p) => ({ key: `/persons/${p.fdId}`, ttl: 24 * 3_600_000, run: () => getPerson(p.fdId) })),
  ];
  const ages = await cacheTimes(jobs.map((j) => `fd:${j.key}`));
  const now = Date.now();
  // Only entries past their freshness, most overdue first (never fetched counts as most).
  const due = jobs
    .map((j) => ({ ...j, overdue: now - (ages.get(`fd:${j.key}`) ?? 0) - j.ttl }))
    .filter((j) => j.overdue > 0)
    .sort((a, b) => b.overdue - a.overdue)
    .slice(0, budget);

  const refreshed: string[] = [];
  const failed: string[] = [];
  for (const j of due) {
    try {
      await j.run();
      refreshed.push(j.key);
    } catch {
      failed.push(j.key);
    }
  }
  return { refreshed, failed };
}
