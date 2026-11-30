import "server-only";
import { readCache, writeCache } from "./db";
import { TEAM_BY_FD_ID } from "./teams";
import type { Highlight, MatchTeam } from "./types";

// Match highlights on YouTube, found through YouTube's own search page (no API key,
// no quota). Only uploads from rights holders and the clubs themselves are kept, so
// we never link to a re-upload or a video-game "highlight". Results are kept in
// the shared cache: once a match has highlights they never change.

/** Rights holders and league channels, best first. Thai broadcasters lead: the reader is Thai. */
const BROADCASTERS: [RegExp, number][] = [
  [/^monomax sports$/i, 60],
  [/^truevisions/i, 58],
  [/^laliga ea sports$/i, 55],
  [/^premier league$/i, 55],
  [/^bein sports/i, 45],
  [/^sky sports (premier league|football)$/i, 45],
  [/^nbc sports$/i, 45],
  [/^tnt sports( football)?$/i, 45],
  [/^cbs sports golazo$/i, 45],
  [/^espn fc$/i, 40],
];
/** A club's own channel scores just below the league's. */
const CLUB_SCORE = 50;

const HIGHLIGHT_WORD = /highlight|resumen|ไฮไลท์|ไฮไลต์/i;
const NOT_HIGHLIGHTS = /\b(live|reaction|preview|press conference|interview|prediction|efootball|fc ?2\d|pes|simulation|gameplay|game play)\b/i;

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Words that name a team in a video title: our keywords (English and Thai) plus the API's name. */
function names(t: MatchTeam): string[] {
  const ours = t.id ? TEAM_BY_FD_ID[t.id] : undefined;
  return [...new Set([t.name, ...(ours ? [ours.name, ...ours.en, ...ours.th] : [])].map(fold))];
}

const UNIT_MS: Record<string, number> = { second: 1e3, minute: 6e4, hour: 36e5, day: 864e5, week: 6048e5, month: 2592e6, year: 31536e6 };
const SHORT_UNIT: Record<string, string> = { s: "second", m: "minute", min: "minute", h: "hour", d: "day", w: "week", mo: "month", y: "year" };

/** "6h ago", "3 days ago", "Streamed 2 weeks ago" → age in ms (rounded down to its unit) and the unit. */
function age(text: string | undefined): { ms: number; unit: number } | null {
  const m = /(\d+)\s*(second|minute|hour|day|week|month|year|mo|min|s|m|h|d|w|y)s?\b/i.exec(text ?? "");
  if (!m) return null;
  const unit = UNIT_MS[(SHORT_UNIT[m[2].toLowerCase()] ?? m[2]).toLowerCase()];
  return unit ? { ms: Number(m[1]) * unit, unit } : null;
}

/** "5:42" or "1:02:03" → seconds. */
function seconds(text: string | undefined): number {
  return (text ?? "").split(":").reduce((n, p) => n * 60 + Number(p), 0) || 0;
}

interface Found {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  published: string;
}

async function search(query: string): Promise<Found[]> {
  const res = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en&gl=TH`, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
      // Skip the EU cookie-consent interstitial.
      Cookie: "CONSENT=YES+1; SOCS=CAI",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`YouTube responded ${res.status}`);
  const html = await res.text();
  const json = /var ytInitialData = (\{[\s\S]*?\});<\/script>/.exec(html)?.[1];
  if (!json) throw new Error("YouTube search page had no results data");
  const found: Found[] = [];
  JSON.parse(json, (key, v) => {
    if (key === "videoRenderer" && v?.videoId) {
      found.push({
        videoId: v.videoId,
        title: v.title?.runs?.map((r: { text: string }) => r.text).join("") ?? "",
        channel: v.ownerText?.runs?.[0]?.text ?? "",
        duration: v.lengthText?.simpleText ?? "",
        published: v.publishedTimeText?.simpleText ?? "",
      });
    }
    return v;
  });
  // A real search always lists something; nothing means YouTube served another page.
  if (found.length === 0) throw new Error("YouTube search returned no videos");
  return found;
}

export interface HighlightQuery {
  matchId: number;
  home: MatchTeam;
  away: MatchTeam;
  /** Kick-off time (ISO). */
  utcDate: string;
}

/** Trusted highlight uploads for one finished match, best first (at most 4). */
async function findHighlights(q: HighlightQuery): Promise<Highlight[]> {
  const home = names(q.home);
  const away = names(q.away);
  const mentions = (title: string, ns: string[]) => ns.some((n) => title.includes(n));
  const sinceKickoff = Date.now() - new Date(q.utcDate).getTime();

  const results = await search(`${q.home.name} vs ${q.away.name} highlights`);
  const picked = results
    .map((v) => {
      const title = fold(v.title);
      const channel = fold(v.channel);
      if (NOT_HIGHLIGHTS.test(v.title)) return null;
      if (!mentions(title, home) || !mentions(title, away)) return null;
      const len = seconds(v.duration);
      if (len < 45 || len > 25 * 60) return null;
      // Uploaded after kick-off. "2 months ago" is rounded down, so it is the least the
      // video's age can be. Slack of one unit, at most two days, covers months of 30 vs 31 days.
      const a = age(v.published);
      if (!a || a.ms > sinceKickoff + Math.min(a.unit, 2 * 864e5)) return null;

      const club = [home, away].some((ns) => ns.some((n) => channel === n || channel === `${n} fc` || channel === `fc ${n}`));
      const score = BROADCASTERS.find(([re]) => re.test(v.channel))?.[1] ?? (club ? CLUB_SCORE : 0);
      if (!score) return null;
      // Broadcasters also post interviews with the score in the title, so they must
      // say "highlights". Clubs often title theirs just "DEPORTIVO 1 vs 5 FC BARCELONA".
      const highlight = HIGHLIGHT_WORD.test(v.title) || (club && /\d\s*[-–x]\s*\d|\d\s+vs\s+\d/i.test(v.title));
      if (!highlight) return null;
      return { score, v };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.score - a.score);

  // One video per channel.
  const seen = new Set<string>();
  return picked
    .filter(({ v }) => !seen.has(v.channel) && seen.add(v.channel))
    .slice(0, 4)
    .map(({ v }) => ({ videoId: v.videoId, title: v.title, channel: v.channel, duration: v.duration }));
}

const memory = new Map<string, { data: Highlight[]; ts: number }>();

/**
 * Highlights for a finished match, cached. A match with highlights is kept for good;
 * one without is searched again after 30 minutes for the first three days (uploads
 * come an hour or two after the final whistle), then once a day.
 */
export async function getHighlights(q: HighlightQuery): Promise<Highlight[]> {
  const key = `yt:${q.matchId}:${q.home.id ?? q.home.name}:${q.away.id ?? q.away.name}`;
  const recent = Date.now() - new Date(q.utcDate).getTime() < 3 * 864e5;
  const fresh = (c: { data: Highlight[]; ts: number }) => c.data.length > 0 || Date.now() - c.ts < (recent ? 30 * 6e4 : 864e5);

  const mem = memory.get(key);
  if (mem && fresh(mem)) return mem.data;
  const shared = await readCache<Highlight[]>(key).catch(() => null);
  if (shared && fresh(shared)) {
    memory.set(key, shared);
    return shared.data;
  }
  try {
    const data = await findHighlights(q);
    memory.set(key, { data, ts: Date.now() });
    await writeCache(key, data).catch(() => {});
    return data;
  } catch (e) {
    const stale = mem ?? shared;
    if (stale) return stale.data;
    throw e;
  }
}
