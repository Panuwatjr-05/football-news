import { getTeamMatches, NoKeyError } from "@/lib/football";
import { TEAM_BY_ID } from "@/lib/teams";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/team/[id]">) {
  const { id } = await ctx.params;
  const team = TEAM_BY_ID[id];
  if (!team) return Response.json({ error: "not_found" }, { status: 404 });
  try {
    return Response.json({ matches: await getTeamMatches(team.fdId) });
  } catch (e) {
    if (e instanceof NoKeyError) return Response.json({ error: "no_key" });
    return Response.json({ error: "upstream", message: (e as Error).message }, { status: 502 });
  }
}
