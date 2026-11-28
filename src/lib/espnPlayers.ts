import "server-only";
import { readCache, writeCache } from "./db";
import type { League, PlayerProfile, PlayerSeason, PlayerTrait } from "./types";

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
const METRICS: Record<"outfield" | "keeper", { label: string; value: (s: PlayerSeason) => number | null; higher?: boolean }[]> = {
  outfield: [
    { label: "ยิงประตู", value: (s) => per(s.goals, s.apps) },
    { label: "จังหวะยิง", value: (s) => per(s.shots, s.apps) },
    { label: "ยิงตรงกรอบ", value: (s) => (s.shots >= 5 ? s.shotsOnTarget / s.shots : null) },
    { label: "สร้างโอกาส", value: (s) => per(s.assists, s.apps) },
    { label: "โดนฟาวล์", value: (s) => per(s.fouled, s.apps) },
    { label: "วินัย", value: (s) => -per(s.fouls + 3 * s.yellow + 9 * s.red, s.apps) },
  ],
  keeper: [
    { label: "เซฟต่อนัด", value: (s) => per(s.saves, s.apps) },
    { label: "% เซฟ", value: (s) => (s.shotsFaced >= 5 ? s.saves / s.shotsFaced : null) },
    { label: "เสียประตูน้อย", value: (s) => -per(s.conceded, s.apps) },
    { label: "วินัย", value: (s) => -per(s.fouls + 3 * s.yellow + 9 * s.red, s.apps) },
  ],
};

/** Percentile (0–100) of the player against others in the same position with at least 3 games. */
function traits(me: RosterPlayer, all: RosterPlayer[]): { group: number; traits: PlayerTrait[] } {
  const peers = all.filter((p) => p.pos === me.pos && p.season.apps >= 3);
  const metrics = METRICS[me.pos === "G" ? "keeper" : "outfield"];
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
