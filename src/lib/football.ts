import "server-only";
import type { League, Match, StandingRow } from "./types";

// Free tier of https://www.football-data.org — 10 requests/minute.
// PL = Premier League, PD = Primera División (La Liga).
const BASE = "https://api.football-data.org/v4";
const CODES: Record<League, string> = { epl: "PL", laliga: "PD" };
const LEAGUE_BY_CODE: Record<string, League> = { PL: "epl", PD: "laliga" };

export class NoKeyError extends Error {}

const cache = new Map<string, { data: unknown; ts: number }>();

async function fd<T>(path: string, ttlMs: number): Promise<T> {
  const key = process.env.FOOTBALL_DATA_API_KEY;
  if (!key) throw new NoKeyError("FOOTBALL_DATA_API_KEY is not set");

  const hit = cache.get(path);
  if (hit && Date.now() - hit.ts < ttlMs) return hit.data as T;

  const res = await fetch(BASE + path, { headers: { "X-Auth-Token": key }, cache: "no-store" });
  if (!res.ok) {
    // Serve stale data rather than failing if we have it (e.g. rate limited).
    if (hit) return hit.data as T;
    throw new Error(`football-data.org responded ${res.status}`);
  }
  const data = (await res.json()) as T;
  cache.set(path, { data, ts: Date.now() });
  return data;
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

/** All of a team's matches (any competition) from 60 days ago to 60 days ahead. */
export async function getTeamMatches(fdId: number): Promise<Match[]> {
  const path = `/teams/${fdId}/matches?dateFrom=${bkkDate(-60)}&dateTo=${bkkDate(60)}`;
  // Refresh every minute around a match (from 30 min before kick-off until 3 h after,
  // which covers extra time and penalties in cup ties). Otherwise every 10 minutes.
  const hit = cache.get(path)?.data as { matches: FdMatch[] } | undefined;
  const now = Date.now();
  const busy = hit?.matches.some((m) => {
    const t = new Date(m.utcDate).getTime();
    return now > t - 30 * 60_000 && now < t + 3 * 3_600_000;
  });
  const data = await fd<{ matches: FdMatch[] }>(path, busy ? 60_000 : 10 * 60_000);
  return data.matches.map(toMatch).sort((a, b) => a.utcDate.localeCompare(b.utcDate));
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
    goalDifference: r.goalDifference,
    points: r.points,
  }));
}
