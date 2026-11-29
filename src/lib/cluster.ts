import type { Article } from "./types";

// Groups stories that several outlets ran about the same thing, e.g.
// "ผีแดงต่อสัญญาบรูโน" from five Thai sites → one card with "+4 แหล่งข่าว".
//
// Two stories are "the same" when they are in the same language, published
// within WINDOW of each other, share a team (if either is tagged), and share
// enough *rare* words — rare words (player names, specific events) weigh more
// than common ones ("แมนยู", "ศึก", "premier").

const WINDOW_MS = 48 * 60 * 60 * 1000;
const MIN_SCORE = 7; // sum of IDF of shared words; tuned on real feeds

const STOP = new Set(
  (
    "the a an of to in on at for and or but with from by is are was be as it its this that after before over vs v " +
    "his her their they he she we you new says say said will can could have has not no up out into about premier league laliga " +
    "ที่ และ ใน ของ กับ ได้ จะ เป็น ไม่ ก่อน หลัง ให้ มี แล้ว ว่า ยัง เกม ศึก บอล ลีก นัด พร้อม เผย ถึง จาก โดย ต่อ คน ทีม หรือ แต่ ก็ ไป มา อีก ด้วย เมื่อ"
  ).split(" "),
);

const segTh = new Intl.Segmenter("th", { granularity: "word" });
const segEn = new Intl.Segmenter("en", { granularity: "word" });

function tokens(a: Article): Set<string> {
  const seg = a.lang === "th" ? segTh : segEn;
  const out = new Set<string>();
  for (const s of seg.segment(a.title.toLowerCase())) {
    const w = s.segment.trim();
    if (s.isWordLike && w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w)) out.add(w);
  }
  return out;
}

/** Prefer a story with a picture, then a direct outlet over Google News, then the newest. */
function rank(a: Article): number {
  return (a.image ? 2 : 0) + (a.url.includes("news.google.com") ? 0 : 1);
}

export function clusterArticles(items: Article[]): Article[] {
  const toks = items.map(tokens);
  const df = new Map<string, number>();
  for (const t of toks) for (const w of t) df.set(w, (df.get(w) ?? 0) + 1);
  const idf = (w: string) => Math.log(items.length / (df.get(w) ?? 1));

  const groupOf = new Array<number>(items.length).fill(-1);
  const groups: number[][] = [];

  // items are sorted newest first
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    const ta = new Date(a.publishedAt).getTime();
    let best = -1;
    let bestScore = 0;
    for (let g = 0; g < groups.length; g++) {
      const lead = items[groups[g][0]];
      if (lead.lang !== a.lang) continue;
      if (Math.abs(new Date(lead.publishedAt).getTime() - ta) > WINDOW_MS) continue;
      if ((lead.teams.length || a.teams.length) && !lead.teams.some((t) => a.teams.includes(t))) continue;
      let score = 0;
      for (const w of toks[i]) if (toks[groups[g][0]].has(w)) score += idf(w);
      if (score > bestScore) {
        bestScore = score;
        best = g;
      }
    }
    if (best >= 0 && bestScore >= MIN_SCORE) {
      groups[best].push(i);
      groupOf[i] = best;
    } else {
      groupOf[i] = groups.length;
      groups.push([i]);
    }
  }

  return groups.map((idxs) => {
    const members = idxs.map((i) => items[i]);
    const lead = [...members].sort((x, y) => rank(y) - rank(x) || y.publishedAt.localeCompare(x.publishedAt))[0];
    const newest = members[0].publishedAt;
    const seen = new Set([lead.source]);
    const related = members
      .filter((m) => m !== lead && !seen.has(m.source) && seen.add(m.source))
      .map((m) => ({ source: m.source, url: m.url }));
    return {
      ...lead,
      publishedAt: newest,
      teams: [...new Set(members.flatMap((m) => m.teams))],
      breaking: members.some((m) => m.breaking),
      // Lead's own flag only: one loosely-matched member shouldn't relabel the story.
      transfer: lead.transfer,
      // Lead only too: groups are loose, and a Romano line in one member doesn't make the story his.
      romano: lead.romano,
      related,
    };
  });
}
