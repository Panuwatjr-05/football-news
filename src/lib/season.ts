import type { Match } from "./types";

export type Result = "W" | "D" | "L";

export const RESULT_TH: Record<Result, string> = { W: "ชนะ", D: "เสมอ", L: "แพ้" };
export const RESULT_STYLE: Record<Result, string> = {
  W: "bg-pitch text-white",
  D: "bg-zinc-600 text-white",
  L: "bg-red-600 text-white",
};

/** The team's own goals first, then the opponent's. */
export function scoreFor(m: Match, fdId: number): [number, number] | null {
  if (m.homeScore === null || m.awayScore === null) return null;
  return m.home.id === fdId ? [m.homeScore, m.awayScore] : [m.awayScore, m.homeScore];
}

export function resultFor(m: Match, fdId: number): Result | null {
  const s = m.status === "FINISHED" ? scoreFor(m, fdId) : null;
  if (!s) return null;
  return s[0] > s[1] ? "W" : s[0] < s[1] ? "L" : "D";
}

export interface SeasonRecord {
  played: number;
  won: number;
  draw: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
}

export function recordOf(matches: Match[], fdId: number): SeasonRecord {
  const r: SeasonRecord = { played: 0, won: 0, draw: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 };
  for (const m of matches) {
    const res = resultFor(m, fdId);
    const s = scoreFor(m, fdId);
    if (!res || !s) continue;
    r.played++;
    r.goalsFor += s[0];
    r.goalsAgainst += s[1];
    if (res === "W") r.won++;
    else if (res === "D") r.draw++;
    else r.lost++;
  }
  return r;
}

const COMPETITION_TH: { [name: string]: string } = {
  "Premier League": "พรีเมียร์ลีก",
  "Primera Division": "ลาลีกา",
  "UEFA Champions League": "ยูฟ่า แชมเปียนส์ลีก",
};
export const competitionTh = (name: string) => COMPETITION_TH[name] ?? name;

/** "2026/27" for a season that kicked off in 2026. */
export function seasonLabel(matches: Match[]): string | null {
  const first = matches[0]?.utcDate;
  if (!first) return null;
  const d = new Date(first);
  const y = d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return `${y}/${String((y + 1) % 100).padStart(2, "0")}`;
}
