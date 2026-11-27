import { getMatches, NoKeyError } from "@/lib/football";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ matches: await getMatches() });
  } catch (e) {
    if (e instanceof NoKeyError) return Response.json({ error: "no_key" });
    return Response.json({ error: "upstream", message: (e as Error).message }, { status: 502 });
  }
}
