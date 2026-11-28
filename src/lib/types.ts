export type League = "epl" | "laliga";
export type Lang = "th" | "en";

export interface Article {
  id: string;
  title: string;
  summary: string;
  url: string;
  image?: string;
  source: string;
  lang: Lang;
  league: League;
  teams: string[];
  publishedAt: string;
  breaking: boolean;
  /** Transfer-market story (signings, loans, contract talks). */
  transfer: boolean;
  /** Other outlets that ran the same story. */
  related: { source: string; url: string }[];
}

export interface SourceStatus {
  name: string;
  ok: boolean;
  count: number;
  error?: string;
}

export interface NewsResponse {
  items: Article[];
  sources: SourceStatus[];
  fetchedAt: string;
}

export interface MatchTeam {
  id?: number;
  name: string;
  crest?: string;
}

export interface Match {
  id: number;
  /** null for matches outside EPL / La Liga (e.g. Champions League on a team page). */
  league: League | null;
  competition: string;
  utcDate: string;
  status: string;
  home: MatchTeam;
  away: MatchTeam;
  homeScore: number | null;
  awayScore: number | null;
  /** League round number; null for cup knockout ties. */
  matchday: number | null;
}

export interface StandingRow {
  position: number;
  team: MatchTeam;
  played: number;
  won: number;
  draw: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
}

export type ApiError = { error: "no_key" | "upstream"; message?: string };
