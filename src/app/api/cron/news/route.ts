import { createHash, timingSafeEqual } from "node:crypto";
import { hasDb } from "@/lib/db";
import { getNews } from "@/lib/news";

// Called every 30 minutes by an outside scheduler (cron-job.org), so stories are
// saved even when nobody has the site open. Protected by CRON_SECRET, passed as
// "Authorization: Bearer <secret>" or ?key=<secret>.
export const dynamic = "force-dynamic";

const digest = (s: string) => createHash("sha256").update(s).digest();

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const given = bearer || new URL(req.url).searchParams.get("key") || "";
  return timingSafeEqual(digest(given), digest(secret));
}

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });

  const data = await getNews();
  const down = data.sources.filter((s) => !s.ok).map((s) => s.name);
  return Response.json({
    ok: true,
    database: hasDb(),
    stories: data.sources.reduce((n, s) => n + s.count, 0),
    sourcesDown: down,
    fetchedAt: data.fetchedAt,
  });
}
