import { getHighlights } from "@/lib/highlights";

export const dynamic = "force-dynamic";

const team = (p: URLSearchParams, side: "home" | "away") => {
  const id = Number(p.get(`${side}Id`));
  return { id: Number.isInteger(id) && id > 0 ? id : undefined, name: (p.get(side) ?? "").slice(0, 60) };
};

/**
 * YouTube highlights of a finished match:
 * /api/highlights?id=<match id>&home=<name>&homeId=<fd id>&away=…&awayId=…&date=<kick-off ISO>
 * The match page passes what it already has, so this costs no football-data request.
 */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const matchId = Number(p.get("id"));
  const home = team(p, "home");
  const away = team(p, "away");
  const date = p.get("date") ?? "";
  if (!Number.isInteger(matchId) || !home.name || !away.name || Number.isNaN(Date.parse(date))) {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  try {
    return Response.json({ videos: await getHighlights({ matchId, home, away, utcDate: date }) });
  } catch (e) {
    return Response.json({ error: "upstream", message: (e as Error).message }, { status: 502 });
  }
}
