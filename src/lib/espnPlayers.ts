import "server-only";
import { readCache, writeCache } from "./db";
import { getPlayerLines, type PlayerLine } from "./espn";
import type { CareerSeason, League, PlayerMatch, PlayerProfile, PlayerSeason, PlayerTrait } from "./types";

// Player bios and season stats from ESPN's team rosters (no key, no rate limit we
// have hit). A whole league's rosters also let us rank a player against everyone
// else in the same position, for the traits chart.
const BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const SLUG: Record<League, string> = { epl: "eng.1", laliga: "esp.1" };
const TTL = 6 * 3_600_000;

type Pos = "G" | "D" | "M" | "F";

interface EspnStat { name: string; value: number }
interface EspnAthlete {
  id: string;
  displayName: string;
  fullName?: string;
  age?: number;
  dateOfBirth?: string;
  height?: number;
  weight?: number;
  citizenship?: string;
  flag?: { href?: string };
  jersey?: string;
  position?: { abbreviation?: string };
  statistics?: { splits?: { categories?: { stats: EspnStat[] }[] } };
}

export interface RosterPlayer {
  id: string;
  name: string;
  /** Lower-case, accents removed, for matching our player list. */
  key: string;
  teamId: string;
  team: string;
  teamColor: string | null;
  pos: Pos;
  age: number | null;
  dob: string | null;
  heightCm: number | null;
  weightKg: number | null;
  country: string | null;
  flag: string | null;
  jersey: string | null;
  season: PlayerSeason;
}

export const nameKey = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ø/gi, "o")
    .replace(/æ/gi, "ae")
    .replace(/ß/g, "ss")
    .toLowerCase()
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const POS: Record<string, Pos> = { G: "G", GK: "G", D: "D", M: "M", F: "F" };

function seasonOf(a: EspnAthlete): PlayerSeason {
  const all = (a.statistics?.splits?.categories ?? []).flatMap((c) => c.stats);
  const v = (n: string) => all.find((s) => s.name === n)?.value ?? 0;
  const apps = v("appearances");
  return {
    apps,
    starts: Math.max(0, apps - v("subIns")),
    goals: v("totalGoals"),
    assists: v("goalAssists"),
    shots: v("totalShots"),
    shotsOnTarget: v("shotsOnTarget"),
    fouls: v("foulsCommitted"),
    fouled: v("foulsSuffered"),
    offsides: v("offsides"),
    yellow: v("yellowCards"),
    red: v("redCards"),
    saves: v("saves"),
    shotsFaced: v("shotsFaced"),
    conceded: v("goalsConceded"),
  };
}

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`ESPN responded ${res.status}`);
  return (await res.json()) as T;
}

interface EspnTeam { id: string; displayName: string; color?: string }

async function rosterOf(slug: string, t: EspnTeam): Promise<RosterPlayer[]> {
  const data = await json<{ athletes?: EspnAthlete[] }>(`${BASE}/${slug}/teams/${t.id}/roster`);
  return (data.athletes ?? []).map((a) => ({
    id: a.id,
    name: a.displayName,
    key: nameKey(a.fullName ?? a.displayName),
    teamId: t.id,
    team: t.displayName,
    teamColor: t.color && /^[0-9a-f]{6}$/i.test(t.color) ? `#${t.color.toLowerCase()}` : null,
    pos: POS[a.position?.abbreviation ?? ""] ?? "M",
    age: a.age ?? null,
    dob: a.dateOfBirth ?? null,
    heightCm: a.height ? Math.round(a.height * 2.54) : null,
    weightKg: a.weight ? Math.round(a.weight * 0.4536) : null,
    country: a.citizenship ?? null,
    flag: a.flag?.href ?? null,
    jersey: a.jersey ?? null,
    season: seasonOf(a),
  }));
}

const memory = new Map<string, { data: RosterPlayer[]; ts: number }>();
const inflight = new Map<string, Promise<RosterPlayer[]>>();

/** Every player in a competition's squads (or one team's, with `teamId`), cached for 6 hours. */
async function players(slug: string, teamId?: string): Promise<RosterPlayer[]> {
  const key = `espn:players:${slug}${teamId ? `:${teamId}` : ""}`;
  const hit = memory.get(key);
  if (hit && Date.now() - hit.ts < TTL) return hit.data;
  const running = inflight.get(key);
  if (running) return running;

  const job = (async () => {
    const shared = await readCache<RosterPlayer[]>(key);
    if (shared && Date.now() - shared.ts < TTL) {
      memory.set(key, shared);
      return shared.data;
    }
    try {
      const { sports } = await json<{ sports: { leagues: { teams: { team: EspnTeam }[] }[] }[] }>(`${BASE}/${slug}/teams`);
      const teams = sports[0].leagues[0].teams.map((x) => x.team).filter((t) => !teamId || t.id === teamId);
      const rosters = await Promise.allSettled(teams.map((t) => rosterOf(slug, t)));
      const data = rosters.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      if (data.length === 0) throw new Error("ESPN returned no players");
      memory.set(key, { data, ts: Date.now() });
      await writeCache(key, data);
      return data;
    } catch (e) {
      const stale = hit ?? shared;
      if (stale) return stale.data;
      throw e;
    }
  })().finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

/** Find one of our players in ESPN's squads: full name first, then surname plus first initial. */
function find(list: RosterPlayer[], name: string, aliases: string[]): RosterPlayer | undefined {
  const k = nameKey(name);
  const exact = list.filter((p) => p.key === k || nameKey(p.name) === k);
  if (exact.length) return exact.sort((a, b) => b.season.apps - a.season.apps)[0];
  const parts = k.split(" ");
  const last = parts.at(-1)!;
  const loose = list.filter((p) => {
    const pk = nameKey(p.name).split(" ");
    return pk.at(-1) === last && pk[0][0] === parts[0][0];
  });
  if (loose.length) return loose.sort((a, b) => b.season.apps - a.season.apps)[0];
  const alias = aliases.map(nameKey);
  return list.find((p) => alias.includes(nameKey(p.name)) || alias.includes(nameKey(p.name).split(" ").at(-1)!));
}

// ---------- traits ----------

const per = (n: number, apps: number) => (apps ? n / apps : 0);
type Metric = { label: string; value: (s: PlayerSeason) => number | null };
const cards = (s: PlayerSeason) => -per(3 * s.yellow + 9 * s.red, s.apps);
const METRICS: Record<Pos, Metric[]> = {
  // Forwards: finishing and threat.
  F: [
    { label: "ยิงประตู", value: (s) => per(s.goals, s.apps) },
    { label: "จังหวะยิง", value: (s) => per(s.shots, s.apps) },
    { label: "ยิงตรงกรอบ", value: (s) => (s.shots >= 5 ? s.shotsOnTarget / s.shots : null) },
    { label: "สร้างโอกาส", value: (s) => per(s.assists, s.apps) },
    { label: "ดึงฟาวล์", value: (s) => per(s.fouled, s.apps) },
    { label: "ตัวจริง", value: (s) => s.starts },
  ],
  // Midfielders: creating, arriving in the box, carrying the ball.
  M: [
    { label: "สร้างโอกาส", value: (s) => per(s.assists, s.apps) },
    { label: "ยิงประตู", value: (s) => per(s.goals, s.apps) },
    { label: "จังหวะยิง", value: (s) => per(s.shots, s.apps) },
    { label: "ดึงฟาวล์", value: (s) => per(s.fouled, s.apps) },
    { label: "ฟาวล์น้อย", value: (s) => -per(s.fouls, s.apps) },
    { label: "ตัวจริง", value: (s) => s.starts },
  ],
  // Defenders: goals against while on the pitch, discipline, being first choice, a threat going forward.
  D: [
    { label: "เสียประตูน้อย", value: (s) => -per(s.conceded, s.apps) },
    { label: "ฟาวล์น้อย", value: (s) => -per(s.fouls, s.apps) },
    { label: "โดนใบน้อย", value: cards },
    { label: "ตัวจริง", value: (s) => s.starts },
    { label: "เกมรุก", value: (s) => per(s.goals + s.assists, s.apps) },
    { label: "ดึงฟาวล์", value: (s) => per(s.fouled, s.apps) },
  ],
  G: [
    { label: "เซฟต่อนัด", value: (s) => per(s.saves, s.apps) },
    { label: "% เซฟ", value: (s) => (s.shotsFaced >= 5 ? s.saves / s.shotsFaced : null) },
    { label: "เสียประตูน้อย", value: (s) => -per(s.conceded, s.apps) },
    { label: "ตัวจริง", value: (s) => s.starts },
    { label: "โดนใบน้อย", value: cards },
  ],
};

/** Percentile (0–100) of the player against others in the same position with at least 3 games. */
function traits(me: RosterPlayer, all: RosterPlayer[]): { group: number; traits: PlayerTrait[] } {
  const peers = all.filter((p) => p.pos === me.pos && p.season.apps >= 3);
  const metrics = METRICS[me.pos];
  const out = metrics.map((m) => {
    const mine = m.value(me.season);
    const values = peers.map((p) => m.value(p.season)).filter((v): v is number => v !== null);
    if (mine === null || values.length < 5) return { label: m.label, pct: null };
    const below = values.filter((v) => v < mine).length;
    const equal = values.filter((v) => v === mine).length;
    return { label: m.label, pct: Math.round(((below + equal / 2) / values.length) * 100) };
  });
  return { group: peers.length, traits: out };
}

const POS_TH: Record<Pos, string> = { G: "ผู้รักษาประตู", D: "กองหลัง", M: "กองกลาง", F: "กองหน้า" };

export async function getPlayerProfile(league: League, name: string, aliases: string[]): Promise<PlayerProfile | null> {
  const all = await players(SLUG[league]);
  const me = find(all, name, aliases);
  if (!me) return null;
  const ucl = await players("uefa.champions", me.teamId)
    .then((list) => list.find((p) => p.id === me.id) ?? null)
    .catch(() => null);
  // Too few games for per-game numbers to mean anything.
  const { group, traits: t } = me.season.apps >= 3 ? traits(me, all) : { group: 0, traits: [] };
  return {
    espnId: me.id,
    team: me.team,
    teamColor: me.teamColor,
    position: POS_TH[me.pos],
    heightCm: me.heightCm,
    weightKg: me.weightKg,
    dob: me.dob,
    country: me.country,
    flag: me.flag,
    jersey: me.jersey,
    league: me.season,
    ucl: ucl && ucl.season.apps > 0 ? ucl.season : null,
    traits: t,
    traitsVs: `${POS_TH[me.pos]} ${group} คนในลีก`,
  };
}

/** Load both leagues' squads into the shared cache (called by the scheduled job). */
export async function warmPlayers(): Promise<number> {
  const lists = await Promise.allSettled((Object.values(SLUG) as string[]).map((slug) => players(slug)));
  return lists.reduce((n, r) => n + (r.status === "fulfilled" ? r.value.length : 0), 0);
}

// ---------- cups ----------

/** Club competitions besides the league and the Champions League (which football-data covers). */
const CUPS: Record<League, string[]> = {
  epl: ["eng.fa", "eng.league_cup", "eng.charity", "uefa.europa", "uefa.europa.conf", "uefa.super_cup"],
  laliga: ["esp.copa_del_rey", "esp.super_cup", "uefa.europa", "uefa.europa.conf", "uefa.super_cup"],
};

/** A player's goals and assists this season in those other competitions. */
export interface CupTally {
  goals: number;
  assists: number;
}

interface EspnStatsPage {
  filters?: { name: string; options?: { value: string }[] }[];
  categories?: { labels?: string[]; names?: string[]; statistics?: { season?: { year: number }; stats: string[] }[] }[];
}

const STATS = (id: string, league?: string) =>
  `https://site.web.api.espn.com/apis/common/v3/sports/soccer/athletes/${id}/stats${league ? `?league=${league}` : ""}`;

async function cupTally(espnId: string, league: League, season: number): Promise<CupTally> {
  // The stats page lists every competition the player has played in; ask only for those.
  const first = await json<EspnStatsPage>(STATS(espnId));
  const played = new Set(first.filters?.find((f) => f.name === "league")?.options?.map((o) => o.value) ?? []);
  const pages = await Promise.all(CUPS[league].filter((c) => played.has(c)).map((c) => json<EspnStatsPage>(STATS(espnId, c))));
  const tally = { goals: 0, assists: 0 };
  for (const p of pages) {
    const cat = p.categories?.[0];
    const labels = cat?.labels ?? cat?.names ?? [];
    for (const row of cat?.statistics ?? []) {
      if (row.season?.year !== season) continue;
      tally.goals += Number(row.stats[labels.indexOf("G")]) || 0;
      tally.assists += Number(row.stats[labels.indexOf("A")]) || 0;
    }
  }
  return tally;
}

/**
 * Cup goals for several players at once (null for anyone we can't find on ESPN).
 * Each player's tally is cached for 3 hours; cups are played a few times a season.
 */
export async function getCupTallies(
  league: League,
  wanted: { key: string; name: string; aliases?: string[] }[],
  season: number,
): Promise<Record<string, CupTally | null>> {
  const all = await players(SLUG[league]);
  const out: Record<string, CupTally | null> = {};
  let next = 0;
  const worker = async () => {
    while (next < wanted.length) {
      const w = wanted[next++];
      const me = find(all, w.name, w.aliases ?? []);
      if (!me) {
        out[w.key] = null;
        continue;
      }
      const key = `espn:cups:${me.id}:${season}`;
      const hit = await readCache<CupTally>(key).catch(() => null);
      if (hit && Date.now() - hit.ts < 3 * 3_600_000) {
        out[w.key] = hit.data;
        continue;
      }
      try {
        const data = await cupTally(me.id, league, season);
        await writeCache(key, data).catch(() => {});
        out[w.key] = data;
      } catch {
        out[w.key] = hit?.data ?? null;
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return out;
}

// ---------- career ----------

interface EspnCareer {
  filters?: { name: string; value: string; options: { value: string; displayValue: string }[] }[];
  teams?: Record<string, { id: string; displayName: string; shortDisplayName?: string; color?: string; logos?: { href: string }[] }>;
  leagues?: Record<string, { displayName?: string; abbreviation?: string }>;
  categories?: {
    names?: string[];
    statistics?: { teamId: string; teamSlug: string; leagueSlug?: string; season?: { year: number; displayName?: string }; stats: string[] }[];
  }[];
}

const CAREER = (id: string, team?: string) =>
  `https://site.web.api.espn.com/apis/common/v3/sports/soccer/athletes/${id}/stats${team ? `?team=${team}` : ""}`;

/** A club's league seasons from one ESPN stats page (the club's domestic league is its default). */
function clubSeasons(j: EspnCareer): CareerSeason[] {
  const league = j.filters?.find((f) => f.name === "league")?.value ?? "";
  // National teams and youth sides default to an international competition: leave them out.
  if (!league || /^(fifa|uefa|club|conmebol|concacaf|caf|afc)\./.test(league)) return [];
  const cat = j.categories?.[0];
  const names = cat?.names ?? [];
  const col = (row: string[], n: string) => Number(row[names.indexOf(n)] ?? 0) || 0;
  return (cat?.statistics ?? [])
    .filter((st) => st.season && (!st.leagueSlug || st.leagueSlug === league))
    .map((st) => {
      const t = j.teams?.[st.teamSlug];
      const y = st.season!.year;
      return {
        year: y,
        // "2021-22 German Bundesliga" spans two years; "2018 Norwegian Eliteserien" is one.
        label: /^\d{4}-\d{2}/.test(st.season!.displayName ?? "") ? `${y}/${String(y + 1).slice(2)}` : String(y),
        teamId: st.teamId,
        team: t?.shortDisplayName ?? t?.displayName ?? st.teamSlug,
        color: t?.color && /^[0-9a-f]{6}$/i.test(t.color) ? `#${t.color.toLowerCase()}` : null,
        logo: t?.logos?.[0]?.href ?? null,
        league: j.leagues?.[league]?.displayName ?? league,
        starts: col(st.stats, "STRT"),
        goals: col(st.stats, "G"),
        assists: col(st.stats, "A"),
      };
    });
}

/** League goals season by season across every club ESPN has for the player, oldest first. */
export async function getCareer(espnId: string): Promise<CareerSeason[]> {
  const key = `espn:career:${espnId}`;
  const hit = await readCache<CareerSeason[]>(key);
  if (hit && Date.now() - hit.ts < 24 * 3_600_000) return hit.data;
  try {
    const first = await json<EspnCareer>(CAREER(espnId));
    const current = first.filters?.find((f) => f.name === "team")?.value;
    const others = (first.filters?.find((f) => f.name === "team")?.options ?? []).map((o) => o.value).filter((v) => v !== current);
    const pages = await Promise.allSettled(others.map((t) => json<EspnCareer>(CAREER(espnId, t))));
    const seasons = [first, ...pages.flatMap((p) => (p.status === "fulfilled" ? [p.value] : []))].flatMap(clubSeasons);
    // Oldest first. Two clubs in one season (a January move): the club the player stayed at comes second.
    const lastYear = (teamId: string) => Math.max(...seasons.filter((s) => s.teamId === teamId).map((s) => s.year));
    seasons.sort((a, b) => a.year - b.year || lastYear(a.teamId) - lastYear(b.teamId));
    await writeCache(key, seasons);
    return seasons;
  } catch (e) {
    if (hit) return hit.data;
    throw e;
  }
}

// ---------- match log ----------

interface EspnGameLog {
  names?: string[];
  events?: Record<
    string,
    {
      id: string;
      gameDate: string;
      homeTeamId: string;
      homeTeamScore: string;
      awayTeamScore: string;
      gameResult?: string;
      team?: { id: string };
      opponent?: { displayName?: string; logo?: string };
    }
  >;
  seasonTypes?: { categories?: { events?: { eventId: string; stats: string[] }[] }[] }[];
}

const GAMELOG = (id: string, slug: string) => `https://site.web.api.espn.com/apis/common/v3/sports/soccer/athletes/${id}/gamelog?league=${slug}`;

/** Lines of a finished match, kept in the shared cache: they never change. */
async function linesOf(slug: string, eventId: string): Promise<Record<string, PlayerLine>> {
  const key = `espn:lines:${eventId}`;
  const hit = await readCache<Record<string, PlayerLine>>(key);
  if (hit) return hit.data;
  // One retry: a burst of summary requests now and then has one time out.
  const lines = await getPlayerLines(slug, eventId).catch(() => getPlayerLines(slug, eventId));
  if (Object.keys(lines).length) await writeCache(key, lines);
  return lines;
}

async function logOf(espnId: string, slug: string, comp: PlayerMatch["comp"]): Promise<PlayerMatch[]> {
  const j = await json<EspnGameLog>(GAMELOG(espnId, slug));
  const names = j.names ?? [];
  const rows = (j.seasonTypes ?? []).flatMap((t) => t.categories ?? []).flatMap((c) => c.events ?? []);
  const out = await Promise.all(
    rows.map(async (row): Promise<PlayerMatch | null> => {
      const e = j.events?.[row.eventId];
      if (!e) return null;
      const v = (n: string) => Number(row.stats[names.indexOf(n)] ?? 0) || 0;
      const home = e.homeTeamId === e.team?.id;
      const [hs, as] = [Number(e.homeTeamScore) || 0, Number(e.awayTeamScore) || 0];
      const [gf, ga] = home ? [hs, as] : [as, hs];
      const lines = await linesOf(slug, e.id).catch(() => null);
      // The line-up says the player never came on (ESPN's game log sometimes lists unused substitutes).
      if (lines && Object.keys(lines).length > 0 && !lines[espnId]) return null;
      const line = lines?.[espnId] ?? null;
      return {
        id: e.id,
        date: e.gameDate,
        comp,
        opponent: e.opponent?.displayName ?? "",
        opponentLogo: e.opponent?.logo ?? null,
        home,
        goalsFor: gf,
        goalsAgainst: ga,
        result: gf > ga ? "W" : gf < ga ? "L" : "D",
        starter: line?.starter ?? true,
        minutes: line?.minutes ?? null,
        rating: line?.rating ?? null,
        goals: v("totalGoals"),
        assists: v("goalAssists"),
        shots: v("totalShots"),
        shotsOnTarget: v("shotsOnTarget"),
        fouls: v("foulsCommitted"),
        fouled: v("foulsSuffered"),
        offsides: v("offsides"),
        yellow: v("yellowCards"),
        red: v("redCards"),
        saves: line?.saves ?? 0,
        shotsFaced: line?.shotsFaced ?? 0,
        conceded: line?.conceded ?? 0,
      };
    }),
  );
  return out.filter((m): m is PlayerMatch => m !== null);
}

/** Every league and Champions League match the player has played this season, newest first. Cached for an hour. */
export async function getMatchLog(espnId: string, league: League): Promise<PlayerMatch[]> {
  const key = `espn:log:${espnId}`;
  const hit = await readCache<PlayerMatch[]>(key);
  // A log with a match still missing its line-up is kept only briefly, so the gap fills soon.
  const ttl = hit?.data.some((m) => m.minutes === null) ? 5 * 60_000 : 3_600_000;
  if (hit && Date.now() - hit.ts < ttl) return hit.data;
  try {
    const [dom, ucl] = await Promise.all([
      logOf(espnId, SLUG[league], "league"),
      logOf(espnId, "uefa.champions", "ucl").catch(() => []),
    ]);
    const all = [...dom, ...ucl].sort((a, b) => b.date.localeCompare(a.date));
    await writeCache(key, all);
    return all;
  } catch (e) {
    if (hit) return hit.data;
    throw e;
  }
}
