import "server-only";
import type { Match, MatchDetail, MatchEvent, LineupPlayer, TeamSide } from "./types";

// ESPN's public site API (no key) has what football-data.org's free tier lacks:
// goals, cards, substitutions, team stats and line-ups. We find the ESPN event
// for one of our matches by kickoff time and team names.
const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const SLUG: Record<string, string> = {
  "Premier League": "eng.1",
  "Primera Division": "esp.1",
  "UEFA Champions League": "uefa.champions",
};

const cache = new Map<string, { data: unknown; ts: number }>();
async function get<T>(url: string, ttlMs: number): Promise<T> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.ts < ttlMs) return hit.data as T;
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) {
    if (hit) return hit.data as T;
    throw new Error(`ESPN responded ${res.status}`);
  }
  const data = (await res.json()) as T;
  cache.set(url, { data, ts: Date.now() });
  return data;
}

// ---------- finding the event ----------

interface EspnEvent {
  id: string;
  date: string;
  competitions: { competitors: { homeAway: "home" | "away"; team: { displayName: string; shortDisplayName?: string } }[] }[];
}

const STOP = new Set(["fc", "cf", "afc", "sc", "club", "de", "del", "la", "the", "and", "ud", "cd", "rc", "rcd", "sd", "ca", "real"]);
const tokens = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
/** "Man United" ~ "Manchester United", "Wolves" ~ "Wolverhampton Wanderers". */
const similar = (a: string, b: string) =>
  tokens(a).some((x) => tokens(b).some((y) => x === y || x.startsWith(y) || y.startsWith(x) || x.slice(0, 4) === y.slice(0, 4)));

const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

async function findEvent(m: Match, slug: string): Promise<string | null> {
  const kickoff = new Date(m.utcDate).getTime();
  // ESPN groups days by US time, so look at the UTC day and the one before.
  const days = [ymd(new Date(kickoff)), ymd(new Date(kickoff - 86_400_000))];
  const lists = await Promise.all(
    days.map((d) => get<{ events?: EspnEvent[] }>(`${BASE}/${slug}/scoreboard?dates=${d}`, 5 * 60_000).catch(() => ({ events: [] }))),
  );
  const sameTime = lists
    .flatMap((l) => l.events ?? [])
    .filter((e) => Math.abs(new Date(e.date).getTime() - kickoff) < 3 * 3_600_000);
  const score = (e: EspnEvent) => {
    const c = e.competitions[0].competitors;
    const home = c.find((t) => t.homeAway === "home")?.team.displayName ?? "";
    const away = c.find((t) => t.homeAway === "away")?.team.displayName ?? "";
    return Number(similar(m.home.name, home)) + Number(similar(m.away.name, away));
  };
  const best = sameTime.map((e) => ({ e, s: score(e) })).sort((a, b) => b.s - a.s)[0];
  return best && best.s > 0 ? best.e.id : null;
}

// ---------- the match summary ----------

interface EspnStat { name: string; displayValue: string }
interface EspnAthlete { id?: string; displayName: string; shortName?: string }
interface EspnRosterEntry {
  starter: boolean;
  jersey?: string;
  athlete: EspnAthlete;
  position?: { abbreviation?: string };
  subbedIn?: boolean;
  subbedOut?: boolean;
  formationPlace?: string;
  stats?: { name: string; value: number }[];
}
interface EspnSummary {
  header?: {
    competitions?: {
      status?: { displayClock?: string; type?: { name?: string; state?: string; detail?: string; shortDetail?: string } };
      competitors?: { homeAway: string; score?: string; team: { color?: string; alternateColor?: string; logos?: { href: string }[] } }[];
    }[];
  };
  boxscore?: { teams?: { homeAway?: string; team: { displayName: string }; statistics: EspnStat[] }[] };
  rosters?: { homeAway: string; formation?: string; roster?: EspnRosterEntry[] }[];
  keyEvents?: {
    type?: { type?: string; text?: string };
    text?: string;
    clock?: { displayValue?: string; value?: number };
    team?: { displayName?: string };
    participants?: { athlete?: EspnAthlete }[];
  }[];
  gameInfo?: { venue?: { fullName?: string; address?: { city?: string } }; attendance?: number; officials?: { displayName?: string }[] };
}

// Team stats we pass on (labels live in MatchView).
const STATS = [
  "possessionPct", "totalShots", "shotsOnTarget", "blockedShots", "wonCorners", "totalPasses", "passAccuracy",
  "totalCrosses", "totalTackles", "interceptions", "saves", "foulsCommitted", "offsides", "yellowCards", "redCards",
];

function statsOf(list: EspnStat[]): Record<string, number> {
  const raw = Object.fromEntries(list.map((s) => [s.name, Number(s.displayValue)]));
  const out: Record<string, number> = {};
  for (const k of STATS) {
    if (k === "passAccuracy") {
      if (raw.totalPasses > 0) out[k] = Math.round((raw.accuratePasses / raw.totalPasses) * 100);
    } else if (Number.isFinite(raw[k])) {
      out[k] = k === "possessionPct" ? Math.round(raw[k]) : raw[k];
    }
  }
  return out;
}

function eventOf(e: NonNullable<EspnSummary["keyEvents"]>[number], homeName: string): MatchEvent | null {
  const t = (e.type?.type ?? "").toLowerCase();
  const text = (e.type?.text ?? "").toLowerCase();
  const side: TeamSide = e.team?.displayName === homeName ? "home" : "away";
  const minute = e.clock?.displayValue ?? "";
  const names = (e.participants ?? []).map((p) => p.athlete?.displayName ?? "");
  if (t.includes("goal") || text.includes("goal") || (text.includes("penalty") && text.includes("scored"))) {
    if (text.includes("missed") || text.includes("saved")) return null;
    const kind = text.includes("own") ? "own-goal" : text.includes("penalty") ? "penalty" : "goal";
    // Own goals are credited to the team that benefits.
    return { kind, minute, side, player: names[0] ?? "", other: kind === "goal" ? names[1] : undefined };
  }
  if (t.includes("red") || text.includes("red card")) return { kind: "red", minute, side, player: names[0] ?? "" };
  if (t.includes("yellow")) return { kind: "yellow", minute, side, player: names[0] ?? "" };
  if (t.includes("substitution")) return { kind: "sub", minute, side, player: names[0] ?? "", other: names[1] };
  return null;
}

/** Lines of a formation from back to front, each ordered from the team's right to its left. */
function shapeLineup(formation: string | undefined, starters: LineupPlayer[]): LineupPlayer[][] {
  const gk = starters.filter((p) => p.pos === "G");
  const outfield = starters.filter((p) => p.pos !== "G");
  const depth = (a: string) => {
    if (/^(CD|CB|RB|LB|D|SW|RWB|LWB)/.test(a)) return 1;
    if (/^DM|^CDM/.test(a)) return 2;
    if (/^AM|^CAM/.test(a)) return 4;
    if (/^(F|CF|ST|LF|RF|LW|RW|W)/.test(a)) return 5;
    return 3; // CM, LM, RM, M
  };
  const side = (a: string) => (/^R/.test(a) ? 0 : /-R$/.test(a) ? 1 : /-L$/.test(a) ? 3 : /^L/.test(a) ? 4 : 2);
  outfield.sort((a, b) => depth(a.pos) - depth(b.pos) || side(a.pos) - side(b.pos));
  const counts = (formation ?? "").split("-").map(Number).filter((n) => n > 0);
  if (counts.reduce((a, b) => a + b, 0) !== outfield.length) return [gk, outfield];
  const lines: LineupPlayer[][] = [];
  let i = 0;
  for (const n of counts) {
    lines.push(outfield.slice(i, i + n).sort((a, b) => side(a.pos) - side(b.pos)));
    i += n;
  }
  return [gk, ...lines];
}

type EspnRoster = NonNullable<EspnSummary["rosters"]>[number];

const isDefender = (pos: string) => /^(CD|CB|LB|RB|LWB|RWB|D|SW)/.test(pos);

/**
 * A rough 1–10 match score from the per-player stats ESPN publishes (it has no
 * ratings of its own). Starts at 6.0; goals, assists, shots on target and saves
 * raise it; cards, own goals, fouls and goals conceded lower it; the result counts a little.
 */
function rate(p: Omit<LineupPlayer, "rating">, played: boolean, result: number): number | null {
  if (!played) return null;
  let r = 6 + 0.3 * result;
  r += 1.2 * p.goals + 0.8 * p.assists - 1.2 * p.ownGoals;
  r += 0.25 * p.shotsOnTarget + 0.05 * (p.shots - p.shotsOnTarget);
  r += 0.1 * p.fouled - 0.1 * p.fouls - 0.4 * p.yellow - 1.5 * p.red;
  const fullGame = p.starter && !p.outAt && !p.red;
  if (p.pos === "G") {
    r += 0.35 * p.saves - 0.35 * p.conceded + (fullGame && p.conceded === 0 ? 0.6 : 0);
  } else if (isDefender(p.pos)) {
    r += -0.25 * p.conceded + (fullGame && p.conceded === 0 ? 0.5 : 0);
  } else {
    r -= 0.1 * p.conceded;
  }
  return Math.round(Math.min(10, Math.max(3, r)) * 10) / 10;
}

function lineupOf(r: EspnRoster | undefined, subs: MatchEvent[], result: number) {
  if (!r?.roster?.length) return null;
  const players: LineupPlayer[] = r.roster.map((p) => {
    const stat = (n: string) => p.stats?.find((s) => s.name === n)?.value ?? 0;
    const name = p.athlete.displayName;
    const subIn = subs.find((s) => s.player === name);
    const subOut = subs.find((s) => s.other === name);
    const base = {
      espnId: p.athlete.id,
      name,
      short: p.athlete.shortName ?? name,
      number: p.jersey ?? "",
      pos: p.position?.abbreviation ?? "",
      starter: p.starter,
      goals: stat("totalGoals"),
      assists: stat("goalAssists"),
      yellow: stat("yellowCards"),
      red: stat("redCards"),
      ownGoals: stat("ownGoals"),
      shots: stat("totalShots"),
      shotsOnTarget: stat("shotsOnTarget"),
      saves: stat("saves"),
      conceded: stat("goalsConceded"),
      fouls: stat("foulsCommitted"),
      fouled: stat("foulsSuffered"),
      inAt: p.subbedIn ? (subIn?.minute ?? "") : undefined,
      outAt: p.subbedOut ? (subOut?.minute ?? "") : undefined,
    };
    return { ...base, rating: rate(base, p.starter || !!p.subbedIn || stat("appearances") > 0, result) };
  });
  const starters = players.filter((p) => p.starter);
  return {
    formation: r.formation ?? null,
    lines: shapeLineup(r.formation, starters),
    bench: players.filter((p) => !p.starter).sort((a, b) => Number(!!b.inAt) - Number(!!a.inAt)),
  };
}

const hex = (s?: string) => (s && /^[0-9a-f]{6}$/i.test(s) ? `#${s.toLowerCase()}` : null);
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const close = (a: string, b: string) => {
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 110;
};

/** Each side's colour; when both clubs wear the same colour, the away side uses its second one. */
function teamColors(c: NonNullable<NonNullable<EspnSummary["header"]>["competitions"]>[number] | undefined) {
  const team = (side: string) => c?.competitors?.find((t) => t.homeAway === side)?.team;
  const home = hex(team("home")?.color);
  let away = hex(team("away")?.color);
  if (home && away && close(home, away)) {
    const alt = hex(team("away")?.alternateColor);
    away = alt && !close(home, alt) ? alt : null;
  }
  return { home, away };
}

export async function getMatchDetail(m: Match): Promise<MatchDetail["espn"]> {
  const slug = SLUG[m.competition];
  if (!slug) return null;
  const id = await findEvent(m, slug);
  if (!id) return null;
  // football-data can lag, so also treat the window from kick-off to 2.5 h after as live.
  const sinceKickoff = Date.now() - new Date(m.utcDate).getTime();
  const live = m.status === "IN_PLAY" || m.status === "PAUSED" || (m.status !== "FINISHED" && sinceKickoff > 0 && sinceKickoff < 2.5 * 3_600_000);
  const finished = m.status === "FINISHED";
  const s = await get<EspnSummary>(`${BASE}/${slug}/summary?event=${id}`, live ? 30_000 : finished ? 30 * 60_000 : 5 * 60_000);

  const comp = s.header?.competitions?.[0];
  const box = s.boxscore?.teams ?? [];
  const homeBox = box.find((t) => t.homeAway === "home") ?? box[0];
  const awayBox = box.find((t) => t.homeAway === "away") ?? box[1];
  const homeName = homeBox?.team.displayName ?? "";
  const events = (s.keyEvents ?? []).map((e) => eventOf(e, homeName)).filter((e): e is MatchEvent => e !== null);
  const subs = events.filter((e) => e.kind === "sub");
  const roster = (side: TeamSide) => s.rosters?.find((r) => r.homeAway === side);
  const score = (side: TeamSide) => Number(comp?.competitors?.find((c) => c.homeAway === side)?.score ?? 0);
  const result = (side: TeamSide) => Math.sign(score(side) - score(side === "home" ? "away" : "home"));

  return {
    id,
    state: comp?.status?.type?.state ?? "pre",
    halftime: comp?.status?.type?.name === "STATUS_HALFTIME",
    score: comp?.status?.type?.state && comp.status.type.state !== "pre" && !/POSTPONED|CANCELED|ABANDONED|DELAYED/.test(comp.status.type.name ?? "") ? { home: score("home"), away: score("away") } : null,
    clock: comp?.status?.type?.shortDetail ?? comp?.status?.displayClock ?? "",
    events,
    stats: homeBox && awayBox ? { home: statsOf(homeBox.statistics), away: statsOf(awayBox.statistics) } : null,
    lineups: { home: lineupOf(roster("home"), subs, result("home")), away: lineupOf(roster("away"), subs, result("away")) },
    colors: teamColors(comp),
    venue: [s.gameInfo?.venue?.fullName, s.gameInfo?.venue?.address?.city].filter(Boolean).join(", ") || null,
    attendance: s.gameInfo?.attendance ?? null,
    referee: s.gameInfo?.officials?.[0]?.displayName ?? null,
  };
}

/**
 * The match with ESPN's score and status laid over football-data.org's. The free
 * football-data feed can lag by an hour or more after full time; ESPN updates within seconds.
 */
export function withEspnScore(m: Match, espn: MatchDetail["espn"]): Match {
  if (!espn?.score) return m;
  const status = espn.state === "post" ? "FINISHED" : espn.halftime ? "PAUSED" : espn.state === "in" ? "IN_PLAY" : m.status;
  return { ...m, status, homeScore: espn.score.home, awayScore: espn.score.away };
}

// ---------- one player's line in a finished match ----------

export interface PlayerLine {
  starter: boolean;
  minutes: number;
  rating: number | null;
  saves: number;
  conceded: number;
  shotsFaced: number;
}

const minuteOf = (s: string | undefined) => {
  const n = parseInt(s ?? "", 10);
  return Number.isFinite(n) ? n : null;
};

/**
 * Minutes, rating and goalkeeping numbers for everyone who played in an ESPN
 * event, keyed by ESPN athlete id. Finished matches don't change, so callers can keep this.
 */
export async function getPlayerLines(slug: string, eventId: string): Promise<Record<string, PlayerLine>> {
  const s = await get<EspnSummary & { rosters?: { roster?: { athlete: EspnAthlete; stats?: { name: string; value: number }[] }[] }[] }>(
    `${BASE}/${slug}/summary?event=${eventId}`,
    30 * 60_000,
  );
  const comp = s.header?.competitions?.[0];
  const homeName = (s.boxscore?.teams ?? []).find((t) => t.homeAway === "home")?.team.displayName ?? "";
  const subs = (s.keyEvents ?? []).map((e) => eventOf(e, homeName)).filter((e): e is MatchEvent => e?.kind === "sub");
  const score = (side: string) => Number(comp?.competitors?.find((c) => c.homeAway === side)?.score ?? 0);
  const out: Record<string, PlayerLine> = {};
  for (const side of ["home", "away"] as const) {
    const r = s.rosters?.find((x) => x.homeAway === side);
    const shotsFaced = new Map((r?.roster ?? []).map((p) => [p.athlete.id, p.stats?.find((x) => x.name === "shotsFaced")?.value ?? 0]));
    const lineup = lineupOf(r, subs, Math.sign(score(side) - score(side === "home" ? "away" : "home")));
    if (!lineup) continue;
    for (const p of [...lineup.lines.flat(), ...lineup.bench]) {
      if (!p.espnId || p.rating === null) continue;
      const end = p.outAt !== undefined ? (minuteOf(p.outAt) ?? 90) : 90;
      const start = p.starter ? 0 : (minuteOf(p.inAt) ?? 90);
      out[p.espnId] = {
        starter: p.starter,
        minutes: Math.max(1, Math.min(end, 90) - Math.min(start, 89)),
        rating: p.rating,
        saves: p.saves,
        conceded: p.conceded,
        shotsFaced: shotsFaced.get(p.espnId) ?? 0,
      };
    }
  }
  return out;
}
