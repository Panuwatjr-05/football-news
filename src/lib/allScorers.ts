import "server-only";
import { getCupTallies } from "./espnPlayers";
import { getScorers, seasonYear } from "./football";
import { PLAYER_BY_FD_ID } from "./players";
import { TEAM_BY_FD_ID } from "./teams";
import type { League, MatchTeam } from "./types";

// Top scorers across every competition: league and Champions League from football-data
// (freshest), plus domestic cups, Europa / Conference League and super cups from ESPN.

export interface AllCompScorer {
  rank: number;
  player: { id: number; name: string };
  team: MatchTeam;
  goals: number;
  assists: number;
  /** Goals by competition. */
  league: number;
  ucl: number;
  cups: number;
}

/** Players looked up on ESPN: the best by league + Champions League goals; nobody further down catches up through cups. */
const CANDIDATES = 40;

const memory = new Map<League, { data: AllCompScorer[]; ts: number }>();

/** The league's top 20 scorers in all competitions (cached for 10 minutes). */
export async function getAllCompScorers(league: League): Promise<AllCompScorer[]> {
  const hit = memory.get(league);
  if (hit && Date.now() - hit.ts < 10 * 60_000) return hit.data;

  const [domestic, ucl] = await Promise.all([getScorers(league === "epl" ? "PL" : "PD"), getScorers("CL").catch(() => [])]);
  const rows = new Map<number, Omit<AllCompScorer, "rank">>();
  for (const s of domestic) {
    rows.set(s.player.id, { player: s.player, team: s.team, goals: 0, assists: s.assists, league: s.goals, ucl: 0, cups: 0 });
  }
  for (const s of ucl) {
    // Only players of this league's clubs.
    if (!s.team.id || TEAM_BY_FD_ID[s.team.id]?.league !== league) continue;
    const r = rows.get(s.player.id) ?? { player: s.player, team: s.team, goals: 0, assists: 0, league: 0, ucl: 0, cups: 0 };
    r.ucl = s.goals;
    r.assists += s.assists;
    rows.set(s.player.id, r);
  }

  const candidates = [...rows.values()].sort((a, b) => b.league + b.ucl - (a.league + a.ucl)).slice(0, CANDIDATES);
  const cups = await getCupTallies(
    league,
    candidates.map((r) => ({ key: String(r.player.id), name: r.player.name, aliases: PLAYER_BY_FD_ID[r.player.id]?.en })),
    seasonYear(),
  ).catch(() => ({}) as Record<string, null>);

  const totals = candidates
    .map((r) => {
      const c = cups[String(r.player.id)];
      return { ...r, cups: c?.goals ?? 0, assists: r.assists + (c?.assists ?? 0), goals: r.league + r.ucl + (c?.goals ?? 0) };
    })
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists)
    .slice(0, 20);

  let rank = 0;
  let prev = -1;
  const data = totals.map((r, i) => {
    if (r.goals !== prev) {
      rank = i + 1;
      prev = r.goals;
    }
    return { rank, ...r };
  });
  memory.set(league, { data, ts: Date.now() });
  return data;
}
