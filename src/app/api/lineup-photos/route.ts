import { getPlayerPhoto } from "@/lib/photos";
import type { PlayerPhoto } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface Wanted {
  /** ESPN athlete id. */
  id: string;
  name: string;
  team: string;
}

/**
 * Photos for a match's starting line-ups: POST [{ id, name, team }] → { photos, pending }.
 * TheSportsDB allows only a burst of lookups, so a fresh line-up comes back part-done:
 * `pending` lists the players it couldn't look up yet, and the page asks again a little later.
 * Every answer (photo or none) is cached for a month or a day.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Wanted[] | null;
  if (!Array.isArray(body)) return Response.json({ error: "bad_request" }, { status: 400 });
  const wanted = body.filter((w) => /^\d+$/.test(String(w?.id)) && typeof w.name === "string" && typeof w.team === "string").slice(0, 30);

  const photos: Record<string, PlayerPhoto | null> = {};
  const pending: string[] = [];
  let next = 0;
  const worker = async () => {
    while (next < wanted.length) {
      const w = wanted[next++];
      photos[w.id] = await getPlayerPhoto(`espn:${w.id}`, w.name, null, w.team).catch(() => {
        pending.push(w.id);
        return null;
      });
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return Response.json({ photos, pending });
}
