import "server-only";
import { readCache, writeCache } from "./db";
import { nameKey } from "./espnPlayers";
import type { PlayerPhoto } from "./types";

// Player photos from TheSportsDB (free public key "123", about 30 requests a minute).
// It has a transparent cut-out for most first-team players, including youngsters
// that ESPN has no headshot for. Photos rarely change, so they are kept for a month.

interface SdbPlayer {
  strPlayer?: string;
  strSport?: string;
  strTeam?: string | null;
  dateBorn?: string | null;
  strCutout?: string | null;
  strThumb?: string | null;
  strRender?: string | null;
}


async function search(name: string): Promise<SdbPlayer[]> {
  const res = await fetch(`https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=${encodeURIComponent(name)}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`TheSportsDB responded ${res.status}`);
  const data = (await res.json()) as { player?: SdbPlayer[] | null };
  return data.player ?? [];
}

/** The best match for our player: a footballer of that name, born that day when we know it. */
async function find(name: string, dob: string | null, club: string | null): Promise<PlayerPhoto | null> {
  const want = nameKey(name);
  const found = (await search(name)).filter((p) => p.strSport === "Soccer" && (p.strCutout || p.strThumb));
  const day = dob?.slice(0, 10);
  const clubKey = club ? nameKey(club) : "";
  const ranked = found
    .map((p) => {
      let score = 0;
      if (day && p.dateBorn === day) score += 4;
      else if (day && p.dateBorn) return null; // A namesake born on another day.
      if (nameKey(p.strPlayer ?? "") === want) score += 2;
      if (clubKey && p.strTeam && (nameKey(p.strTeam).includes(clubKey) || clubKey.includes(nameKey(p.strTeam)))) score += 1;
      if (p.strCutout) score += 1;
      return { p, score };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.score - a.score);
  const best = ranked[0]?.p;
  if (!best) return null;
  return best.strCutout ? { url: best.strCutout, cutout: true } : { url: best.strThumb!, cutout: false };
}

const memory = new Map<string, { data: PlayerPhoto | null; ts: number }>();
const MONTH = 30 * 864e5;

/** Photo for a player (cached: a month when found, a day when not). */
export async function getPlayerPhoto(key: string, name: string, dob: string | null, club: string | null): Promise<PlayerPhoto | null> {
  const cacheKey = `photo:${key}`;
  const fresh = (c: { data: PlayerPhoto | null; ts: number }) => Date.now() - c.ts < (c.data ? MONTH : 864e5);
  const mem = memory.get(cacheKey);
  if (mem && fresh(mem)) return mem.data;
  const shared = await readCache<PlayerPhoto | null>(cacheKey);
  if (shared && fresh(shared)) {
    memory.set(cacheKey, shared);
    return shared.data;
  }
  try {
    const data = await find(name, dob, club);
    memory.set(cacheKey, { data, ts: Date.now() });
    await writeCache(cacheKey, data);
    return data;
  } catch (e) {
    const stale = mem ?? shared;
    if (stale) return stale.data;
    throw e;
  }
}
