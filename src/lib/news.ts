import "server-only";
import { createHash } from "node:crypto";
import Parser from "rss-parser";
import { clusterArticles } from "./cluster";
import { hasDb, syncArticles, type StoredArticle } from "./db";
import { detectLeague, detectTeams } from "./teams";
import type { Article, Lang, League, NewsResponse, SourceStatus } from "./types";

interface Feed {
  name: string;
  url: string;
  lang: Lang;
  /** Set when the whole feed is about one league. Otherwise the league is detected per item. */
  league?: League;
  /** General sports feed: only keep items that are clearly about football. */
  requireFootball?: boolean;
  /** Google News: titles end with " - <publisher>" and have no useful summary. */
  google?: boolean;
  /** Search for stories carrying Fabrizio Romano's reports (X doesn't offer a free way to read his posts). */
  romano?: boolean;
}

const gnews = (q: string) =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=th&gl=TH&ceid=TH:th`;

const gnewsEn = (q: string) =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-GB&gl=GB&ceid=GB:en`;

export const FEEDS: Feed[] = [
  { name: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/football/premier-league/rss.xml", lang: "en", league: "epl" },
  { name: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/football/spanish-la-liga/rss.xml", lang: "en", league: "laliga" },
  { name: "The Guardian", url: "https://www.theguardian.com/football/premierleague/rss", lang: "en", league: "epl" },
  { name: "The Guardian", url: "https://www.theguardian.com/football/laligafootball/rss", lang: "en", league: "laliga" },
  { name: "Sky Sports", url: "https://www.skysports.com/rss/11661", lang: "en", league: "epl" },
  { name: "Football España", url: "https://www.football-espana.net/feed", lang: "en", league: "laliga" },
  { name: "ESPN", url: "https://www.espn.com/espn/rss/soccer/news", lang: "en" },
  { name: "ไทยรัฐ", requireFootball: true, url: "https://www.thairath.co.th/rss/sport", lang: "th" },
  { name: "ข่าวสด", requireFootball: true, url: "https://www.khaosod.co.th/sports/feed", lang: "th" },
  { name: "มติชน", requireFootball: true, url: "https://www.matichon.co.th/sport/feed", lang: "th" },
  // Listed last so that when a story is in both, the direct feed (which has an image) wins.
  { name: "Google News", url: gnews("พรีเมียร์ลีก"), lang: "th", league: "epl", google: true },
  { name: "Google News", url: gnews("ลาลีกา"), lang: "th", league: "laliga", google: true },
  { name: "Google News", url: gnewsEn('"Fabrizio Romano" when:3d'), lang: "en", google: true, romano: true },
  { name: "Google News", url: gnews("ฟาบริซิโอ โรมาโน"), lang: "th", google: true, romano: true },
];

const MAX_AGE_DAYS = 7;
const MAX_AGE_MS = MAX_AGE_DAYS * 24 * 60 * 60 * 1000; // keep the last 7 days (La Liga feeds update slowly)
const BREAKING_WINDOW_MS = 6 * 60 * 60 * 1000;
const CACHE_TTL_MS = 90 * 1000;

const ROMANO_RE = /fabrizio romano|\bromano\b|here we go|โรมาโน/i;

const FOOTBALL_RE = /ฟุตบอล|บอล|นักเตะ|แข้ง|กุนซือ|ประตู|ลีก|ดาวยิง|football|soccer/i;

const TRANSFER_RE =
  /\b(transfers?|signings?|signs?|signed|loan|bid|contract|swoop|release clause|target|deal|extension|move to|join)\b|ย้ายทีม|ย้ายมา|ย้ายไป|ยืมตัว|เซ็นสัญญา|ต่อสัญญา|ขยายสัญญา|ฉีกสัญญา|ค่าตัว|ดึงตัว|ล่าตัว|คว้าตัว|จ่อคว้า|ตลาดซื้อขาย|ซื้อตัว|ขายตัว|ปล่อยตัว|ข่าวลือ/i;

const BREAKING_RE =
  /\b(breaking|official|confirmed|confirms|sacked|signs|completes|here we go)\b|ด่วน|ทางการ|ปลด|ยืนยัน|เซ็นสัญญา|คอนเฟิร์ม/i;

type MediaAttr = { $?: { url?: string; width?: string } };
type Item = Parser.Item & {
  "content:encoded"?: string;
  mediaThumbnail?: MediaAttr[];
  mediaContent?: MediaAttr[];
  gsource?: string | { _: string };
};

const parser: Parser<object, Item> = new Parser({
  timeout: 10_000,
  headers: { "User-Agent": "Mozilla/5.0 (personal football news reader)" },
  customFields: {
    item: [
      ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
      ["media:content", "mediaContent", { keepArray: true }],
      ["source", "gsource"],
    ],
  },
});

function pickImage(item: Item): string | undefined {
  if (item.enclosure?.url && item.enclosure.type?.startsWith("image")) return item.enclosure.url;
  const contents = (item.mediaContent ?? [])
    .map((m) => ({ url: m.$?.url, w: Number(m.$?.width ?? 0) }))
    .filter((m) => m.url)
    .sort((a, b) => b.w - a.w);
  if (contents[0]?.url) return contents[0].url;
  const thumb = item.mediaThumbnail?.[0]?.$?.url;
  // BBC thumbnails are 240px wide; ask for a sharper version.
  if (thumb) return thumb.replace("/standard/240/", "/standard/480/");
  if (item.enclosure?.url) return item.enclosure.url;
  // WordPress feeds put the cover image inside the HTML body.
  const html = item["content:encoded"] ?? item.content ?? "";
  return html.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i)?.[1];
}

const clean = (s = "") => s.replace(/\s+/g, " ").trim();

// Feed furniture that publishers append to their excerpts: newsletter plugs,
// "Continue reading", WordPress "The post … appeared first on …", "[…]".
const BOILERPLATE = [
  /\bContinue reading\W*$/i,
  /\bRead more\W*$/i,
  /\bThe post\b.*\bappeared first on\b.*$/i,
  /\bSign up (?:for|to)\b[^.!?]*?(?:here|newsletter|Football Daily)[.!]?/gi,
  /\bFixtures \| Tables\b[^.]*?(?:\|[^|.]*){0,4}/gi,
  /\s*\[(?:…|\.\.\.|&#8230;)\]\s*$/,
];
const cleanSummary = (s = "") => BOILERPLATE.reduce((t, re) => t.replace(re, " "), clean(s)).replace(/\s+/g, " ").trim();
const normTitle = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const hash = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 16);

function toArticle(feed: Feed, item: Item, now: number): Article | null {
  if (!item.link || !item.title) return null;
  const published = new Date(item.isoDate ?? item.pubDate ?? now).getTime();
  if (Number.isNaN(published) || now - published > MAX_AGE_MS) return null;

  let title = clean(item.title);
  let source = feed.name;
  let summary = cleanSummary(item.contentSnippet ?? "");

  if (feed.google) {
    const publisher = typeof item.gsource === "string" ? item.gsource : item.gsource?._;
    const cut = title.lastIndexOf(" - ");
    if (cut > 0) {
      source = clean(publisher || title.slice(cut + 3));
      title = title.slice(0, cut);
    } else if (publisher) {
      source = clean(publisher);
    }
    summary = "";
  }

  if (normTitle(summary) === normTitle(title)) summary = "";
  if (summary.length > 220) summary = summary.slice(0, 217).trimEnd() + "…";

  const text = `${title} ${summary}`;
  if (feed.requireFootball && !FOOTBALL_RE.test(text)) return null;
  // The English Romano search also returns foreign-language outlets: keep titles that read as English.
  if (feed.romano && feed.lang === "en" && !/\b(the|to|of|in|on|for|and|with|as|after|from|is|has|will)\b/i.test(title)) return null;
  const teams = detectTeams(text);
  let league = feed.league;
  // A league feed (esp. Google News search) can carry stories about the other
  // league, e.g. a Man Utd story in the "ลาลีกา" search. Trust the teams then.
  if (league && teams.length > 0 && !teams.some((t) => t.league === league)) {
    league = detectLeague(text, teams) ?? league;
  }
  if (!league) {
    if (/\/premierleague\//.test(item.link)) league = "epl";
    else if (/\/laliga\//.test(item.link)) league = "laliga";
    else league = detectLeague(text, teams);
  }
  if (!league) return null; // general sports feed item that isn't EPL / La Liga

  return {
    id: hash(item.link),
    title,
    summary,
    url: item.link,
    image: pickImage(item),
    source,
    lang: feed.lang,
    league,
    teams: teams.map((t) => t.id),
    publishedAt: new Date(published).toISOString(),
    breaking: now - published < BREAKING_WINDOW_MS && BREAKING_RE.test(title),
    // Title only: summaries mention "deal"/"bid" in all sorts of contexts.
    transfer: TRANSFER_RE.test(title),
    romano: !!feed.romano || ROMANO_RE.test(text),
    related: [],
  };
}

/** Last successful items per feed URL, used when a fetch fails. */
const lastGood = new Map<string, Item[]>();

async function buildNews(): Promise<NewsResponse> {
  const now = Date.now();
  const results = await Promise.allSettled<Parser.Output<Item>>(FEEDS.map((f) => parser.parseURL(f.url)));

  const status: { label: string; error?: string }[] = [];
  const fresh = new Map<string, StoredArticle>();

  results.forEach((res, i) => {
    const feed = FEEDS[i];
    const label = feed.romano
      ? `Fabrizio Romano (${feed.lang.toUpperCase()})`
      : feed.league
        ? `${feed.name} (${feed.league === "epl" ? "EPL" : "LaLiga"})`
        : feed.name;
    let error: string | undefined;
    let feedItems: Item[];
    if (res.status === "fulfilled") {
      feedItems = res.value.items;
      lastGood.set(feed.url, feedItems);
    } else {
      // Network hiccup: fall back to what this feed returned last time.
      error = String(res.reason?.message ?? res.reason);
      feedItems = lastGood.get(feed.url) ?? [];
    }
    for (const item of feedItems) {
      const a = toArticle(feed, item, now);
      if (a && !fresh.has(a.id)) fresh.set(a.id, { ...a, feed: label });
    }
    status.push({ label, error });
  });

  // Look up covers before saving, so stored stories keep them.
  await addMissingImages([...fresh.values()]);

  // With a database, the list is everything seen in the last 7 days, not just
  // what the feeds still carry. If the database is down, use the feeds alone.
  let pool = [...fresh.values()];
  if (hasDb()) {
    try {
      const stored = await syncArticles(pool, MAX_AGE_DAYS);
      const byId = new Map(stored.map((a) => [a.id, a]));
      for (const a of pool) byId.set(a.id, a);
      pool = [...byId.values()];
    } catch (e) {
      console.error("news db:", (e as Error).message);
    }
  }

  // One copy per story: prefer one with a cover, then the publisher's own link over Google News.
  const isGoogle = (a: StoredArticle) => a.url.includes("news.google.com");
  pool.sort((a, b) => Number(!!b.image) - Number(!!a.image) || Number(isGoogle(a)) - Number(isGoogle(b)));
  // A story found by the Romano search keeps that mark even when another feed's copy wins.
  const romanoTitles = new Set(pool.filter((a) => a.feed.startsWith("Fabrizio Romano")).map((a) => normTitle(a.title)));
  const seenTitles = new Set<string>();
  const counts = new Map<string, number>();
  const items: Article[] = [];
  for (const { feed, ...a } of pool) {
    const key = normTitle(a.title);
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);
    counts.set(feed, (counts.get(feed) ?? 0) + 1);
    const published = new Date(a.publishedAt).getTime();
    items.push({
      ...a,
      breaking: now - published < BREAKING_WINDOW_MS && BREAKING_RE.test(a.title),
      romano: romanoTitles.has(key) || ROMANO_RE.test(`${a.title} ${a.summary}`),
      related: [],
    });
  }
  items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  await addMissingImages(items);

  const sources: SourceStatus[] = status.map(({ label, error }) => ({ name: label, ok: !error, count: counts.get(label) ?? 0, error }));
  return { items: clusterArticles(items), sources, fetchedAt: new Date(now).toISOString() };
}

// ---------- cover images for feeds without them (ESPN, Football España…) ----------

// url -> og:image (null = page has none / failed). Kept for the life of the server.
const ogCache = new Map<string, string | null>();
const OG_RE = /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*>/i;
const CONTENT_RE = /content=["']([^"']+)["']/i;

async function fetchOgImage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (personal football news reader)" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 300_000); // og tags live in <head>
    const tag = html.match(OG_RE)?.[0];
    const src = tag?.match(CONTENT_RE)?.[1]?.replace(/&amp;/g, "&");
    return src && /^https?:\/\//.test(src) ? src : null;
  } catch {
    return null;
  }
}

async function addMissingImages(items: { url: string; image?: string }[]) {
  // Google News links need JavaScript to reach the publisher, so they're skipped
  // (those stories show a placeholder instead).
  const todo = items.filter((a) => !a.image && !a.url.includes("news.google.com"));
  const uncached = todo.filter((a) => !ogCache.has(a.url)).slice(0, 40);

  const queue = [...uncached];
  const worker = async () => {
    for (let a = queue.shift(); a; a = queue.shift()) ogCache.set(a.url, await fetchOgImage(a.url));
  };
  await Promise.all(Array.from({ length: 6 }, worker));

  for (const a of todo) a.image = ogCache.get(a.url) ?? undefined;
}

let cache: { data: NewsResponse; ts: number } | null = null;
let inflight: Promise<NewsResponse> | null = null;

export async function getNews(): Promise<NewsResponse> {
  if (cache && Date.now() - cache.ts < CACHE_TTL_MS) return cache.data;
  if (!inflight) {
    inflight = buildNews()
      .then((data) => {
        // Don't hold on to an empty result (e.g. the network was down at startup).
        cache = { data, ts: data.items.length ? Date.now() : 0 };
        return data;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}
