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
  /** Reports Fabrizio Romano's news (his name or "here we go" in the story, or from the Romano search). */
  romano?: boolean;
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

/** A player's line in a competition's top-scorer list. */
export interface ScorerRow {
  rank: number;
  player: { id: number; name: string; nationality?: string };
  team: MatchTeam;
  played: number;
  goals: number;
  assists: number;
  penalties: number;
}

/** One player of a club's first-team squad (football-data.org). */
export interface SquadMember {
  id: number;
  name: string;
  pos: "GK" | "DF" | "MF" | "FW";
  /** Exact role as the API words it, e.g. "Centre-Back"; may just be the group. */
  role: string | null;
  dateOfBirth: string | null;
  nationality: string | null;
  shirtNumber: number | null;
}

/** A player's photo (TheSportsDB). */
export interface PlayerPhoto {
  url: string;
  /** A cut-out has a transparent background; otherwise it is a rectangular photo. */
  cutout: boolean;
}

/** A match highlights video on YouTube. */
export interface Highlight {
  videoId: string;
  title: string;
  channel: string;
  /** "5:42" */
  duration: string;
}

export interface PersonInfo {
  id: number;
  name: string;
  dateOfBirth?: string;
  nationality?: string;
  shirtNumber?: number | null;
}

export interface PlayerStats {
  person: PersonInfo | null;
  /** null when the player has not scored in that competition this season. */
  league: ScorerRow | null;
  ucl: ScorerRow | null;
  /** How many players are in the league scorer list we ranked against. */
  leagueScorers: number;
  /** The league's top scorers (up to 10), for the comparison chart. */
  leagueTop: ScorerRow[];
  /** From ESPN; null when the player couldn't be found there. */
  profile: PlayerProfile | null;
}

export type TeamSide = "home" | "away";

/** Something that happened in a match: goals, cards, substitutions. */
export interface MatchEvent {
  kind: "goal" | "penalty" | "own-goal" | "yellow" | "red" | "sub";
  /** e.g. "19'" or "90'+1'". */
  minute: string;
  side: TeamSide;
  /** Scorer, booked player, or the player coming on. */
  player: string;
  /** Assist for a goal, or the player going off for a substitution. */
  other?: string;
}

export interface LineupPlayer {
  /** ESPN athlete id. */
  espnId?: string;
  name: string;
  short: string;
  number: string;
  /** ESPN position code, e.g. G, RB, CD-L, AM, F, SUB. */
  pos: string;
  starter: boolean;
  goals: number;
  assists: number;
  yellow: number;
  red: number;
  ownGoals: number;
  shots: number;
  shotsOnTarget: number;
  saves: number;
  /** Goals the team let in while the player was on the pitch. */
  conceded: number;
  fouls: number;
  fouled: number;
  /** Our own 1–10 score from the match stats; null when the player didn't play. */
  rating: number | null;
  /** Minute the player came on / went off, when substituted. */
  inAt?: string;
  outAt?: string;
}

export interface Lineup {
  formation: string | null;
  /** Goalkeeper first, then each line back to front, ordered from the team's right to left. */
  lines: LineupPlayer[][];
  bench: LineupPlayer[];
}

export interface MatchDetail {
  match: Match;
  /** Details from ESPN; null when the match couldn't be found there. */
  espn: {
    id: string;
    state: string;
    clock: string;
    halftime: boolean;
    /** Score from ESPN once the match has started; it updates faster than football-data.org. */
    score: { home: number; away: number } | null;
    events: MatchEvent[];
    stats: { home: Record<string, number>; away: Record<string, number> } | null;
    lineups: { home: Lineup | null; away: Lineup | null };
    /** Team colours as hex ("#da020e"), picked so the two sides look different. */
    colors: { home: string | null; away: string | null };
    venue: string | null;
    attendance: number | null;
    referee: string | null;
  } | null;
}

/** One competition's season totals for a player, from ESPN. */
export interface PlayerSeason {
  apps: number;
  starts: number;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  fouls: number;
  fouled: number;
  offsides: number;
  yellow: number;
  red: number;
  saves: number;
  shotsFaced: number;
  conceded: number;
}

export interface PlayerTrait {
  label: string;
  /** Percentile against players in the same position; null when there's too little data. */
  pct: number | null;
}

/** Bio, season stats and traits from ESPN's squad lists. */
export interface PlayerProfile {
  espnId: string;
  team: string;
  teamColor: string | null;
  position: string;
  heightCm: number | null;
  weightKg: number | null;
  dob: string | null;
  country: string | null;
  flag: string | null;
  jersey: string | null;
  league: PlayerSeason;
  ucl: PlayerSeason | null;
  traits: PlayerTrait[];
  /** Who the traits compare against, e.g. "กองหน้า 61 คนในลีก". */
  traitsVs: string;
}

/** One club season in a player's career (domestic league only), from ESPN. */
export interface CareerSeason {
  year: number;
  /** "2022/23", or "2018" for calendar-year leagues. */
  label: string;
  teamId: string;
  team: string;
  color: string | null;
  logo: string | null;
  league: string;
  starts: number;
  goals: number;
  assists: number;
}

/** One match a player played this season, from ESPN's game log and match summary. */
export interface PlayerMatch {
  id: string;
  date: string;
  comp: "league" | "ucl";
  opponent: string;
  opponentLogo: string | null;
  home: boolean;
  goalsFor: number;
  goalsAgainst: number;
  result: "W" | "D" | "L";
  starter: boolean;
  /** Approximate, from substitution times; null when the line-up wasn't available. */
  minutes: number | null;
  /** Our own 1–10 score (see rate() in espn.ts). */
  rating: number | null;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  fouls: number;
  fouled: number;
  offsides: number;
  yellow: number;
  red: number;
  saves: number;
  shotsFaced: number;
  conceded: number;
}
