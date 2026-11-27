import { getStandings, NoKeyError } from "@/lib/football";
import type { League } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const league: League = new URL(req.url).searchParams.get("league") === "laliga" ? "laliga" : "epl";
  try {
    return Response.json({ league, table: await getStandings(league) });
  } catch (e) {
    if (e instanceof NoKeyError) return Response.json({ error: "no_key" });
    return Response.json({ error: "upstream", message: (e as Error).message }, { status: 502 });
  }
}
