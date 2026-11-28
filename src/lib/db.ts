import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type { Article, Lang, League } from "./types";

// Postgres (Neon) keeps every story for 7 days, so the feed builds up instead of
// showing only what each RSS feed still lists. Without DATABASE_URL the site
// works as before, straight from the feeds.
const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
const sql: NeonQueryFunction<false, false> | null = url ? neon(url) : null;

export const hasDb = () => sql !== null;

let schema: Promise<unknown> | null = null;
function ensureSchema() {
  schema ??= (async () => {
    await sql!`
      CREATE TABLE IF NOT EXISTS articles (
        id           text PRIMARY KEY,
        url          text NOT NULL,
        title        text NOT NULL,
        summary      text NOT NULL DEFAULT '',
        image        text,
        source       text NOT NULL,
        feed         text NOT NULL,
        lang         text NOT NULL,
        league       text NOT NULL,
        teams        jsonb NOT NULL DEFAULT '[]',
        transfer     boolean NOT NULL DEFAULT false,
        published_at timestamptz NOT NULL,
        first_seen   timestamptz NOT NULL DEFAULT now()
      )`;
    await sql!`CREATE INDEX IF NOT EXISTS articles_published_at ON articles (published_at DESC)`;
  })().catch((e) => {
    schema = null; // try again next time
    throw e;
  });
  return schema;
}

export interface StoredArticle extends Omit<Article, "breaking" | "related"> {
  /** Feed label, e.g. "BBC Sport (EPL)", for the per-source counts. */
  feed: string;
}

/** Save fresh stories (new ones added, known ones refreshed), drop anything past `maxAgeDays`, return the rest. */
export async function syncArticles(fresh: StoredArticle[], maxAgeDays: number): Promise<StoredArticle[]> {
  if (!sql) throw new Error("no database");
  await ensureSchema();

  if (fresh.length > 0) {
    const rows = fresh.map((a) => ({
      id: a.id,
      url: a.url,
      title: a.title,
      summary: a.summary,
      image: a.image ?? null,
      source: a.source,
      feed: a.feed,
      lang: a.lang,
      league: a.league,
      teams: a.teams,
      transfer: a.transfer,
      published_at: a.publishedAt,
    }));
    await sql.query(
      `INSERT INTO articles (id, url, title, summary, image, source, feed, lang, league, teams, transfer, published_at)
       SELECT id, url, title, summary, image, source, feed, lang, league, teams, transfer, published_at
       FROM jsonb_to_recordset($1::jsonb) AS r(
         id text, url text, title text, summary text, image text, source text, feed text,
         lang text, league text, teams jsonb, transfer boolean, published_at timestamptz)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         summary = EXCLUDED.summary,
         image = COALESCE(EXCLUDED.image, articles.image),
         teams = EXCLUDED.teams,
         transfer = EXCLUDED.transfer`,
      [JSON.stringify(rows)],
    );
  }

  await sql.query(`DELETE FROM articles WHERE published_at < now() - make_interval(days => $1)`, [maxAgeDays]);
  const rows = (await sql.query(
    `SELECT id, url, title, summary, image, source, feed, lang, league, teams, transfer, published_at
     FROM articles WHERE published_at >= now() - make_interval(days => $1)
     ORDER BY published_at DESC`,
    [maxAgeDays],
  )) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    url: String(r.url),
    title: String(r.title),
    summary: String(r.summary ?? ""),
    image: r.image ? String(r.image) : undefined,
    source: String(r.source),
    feed: String(r.feed),
    lang: r.lang as Lang,
    league: r.league as League,
    teams: Array.isArray(r.teams) ? (r.teams as string[]) : [],
    transfer: Boolean(r.transfer),
    publishedAt: new Date(r.published_at as string).toISOString(),
  }));
}

// ---------- shared API cache ----------
// Every Vercel instance has its own memory, so without this each one calls
// football-data.org on its own and the 10-requests-a-minute limit runs out.

let cacheTable: Promise<unknown> | null = null;
function ensureCacheTable() {
  cacheTable ??= sql!`
    CREATE TABLE IF NOT EXISTS api_cache (
      key        text PRIMARY KEY,
      data       jsonb NOT NULL,
      fetched_at timestamptz NOT NULL DEFAULT now()
    )`.catch((e) => {
    cacheTable = null;
    throw e;
  });
  return cacheTable;
}

/** A cached response and when it was fetched, or null. Never throws: the cache is optional. */
export async function readCache<T>(key: string): Promise<{ data: T; ts: number } | null> {
  if (!sql) return null;
  try {
    await ensureCacheTable();
    const rows = (await sql.query(`SELECT data, fetched_at FROM api_cache WHERE key = $1`, [key])) as { data: T; fetched_at: string }[];
    return rows[0] ? { data: rows[0].data, ts: new Date(rows[0].fetched_at).getTime() } : null;
  } catch {
    return null;
  }
}

export async function writeCache(key: string, data: unknown): Promise<void> {
  if (!sql) return;
  try {
    await ensureCacheTable();
    await sql.query(
      `INSERT INTO api_cache (key, data, fetched_at) VALUES ($1, $2::jsonb, now())
       ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, fetched_at = now()`,
      [key, JSON.stringify(data)],
    );
  } catch {
    // A failed write only means the next request fetches again.
  }
}

/** When each of these cache keys was last fetched (missing keys are left out). */
export async function cacheTimes(keys: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!sql || keys.length === 0) return out;
  try {
    await ensureCacheTable();
    const rows = (await sql.query(`SELECT key, fetched_at FROM api_cache WHERE key = ANY($1::text[])`, [keys])) as {
      key: string;
      fetched_at: string;
    }[];
    for (const r of rows) out.set(r.key, new Date(r.fetched_at).getTime());
  } catch {
    // No ages means everything looks missing; the warm-up just works through the list.
  }
  return out;
}
