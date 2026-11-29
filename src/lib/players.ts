import { TEAM_BY_FD_ID } from "./teams";
import type { League, ScorerRow } from "./types";

export type Position = "GK" | "DF" | "MF" | "FW";
export const POSITION_TH: Record<Position, string> = { GK: "ผู้รักษาประตู", DF: "กองหลัง", MF: "กองกลาง", FW: "กองหน้า" };

export interface Player {
  /** URL slug: /player/<id> */
  id: string;
  /** Person id on football-data.org */
  fdId: number;
  name: string;
  nameTh: string;
  /** Our team id (see teams.ts). */
  team: string;
  league: League;
  pos: Position;
  /** Keywords that tag a news story with this player. English matches whole words; Thai matches substrings. */
  en: string[];
  th: string[];
  /** Players outside our list: their club as football-data.org names it (it may not be one of ours). */
  club?: { fdId: number; name: string };
}

// Well-known players of the 2026–27 season, picked from the clubs' current squads.
// Update when they move: the id stays, the team changes.
export const PLAYERS: Player[] = [
  // ---------- Premier League ----------
  { id: "haaland", fdId: 38101, name: "Erling Haaland", nameTh: "เออร์ลิง ฮาลันด์", team: "mancity", league: "epl", pos: "FW", en: ["Haaland"], th: ["ฮาลันด์", "ฮาแลนด์"] },
  { id: "foden", fdId: 7888, name: "Phil Foden", nameTh: "ฟิล โฟเดน", team: "mancity", league: "epl", pos: "MF", en: ["Foden"], th: ["โฟเดน", "โฟเด้น"] },
  { id: "cherki", fdId: 133242, name: "Rayan Cherki", nameTh: "ราย็อง แชร์กี", team: "mancity", league: "epl", pos: "MF", en: ["Cherki"], th: ["แชร์กี", "เชอร์กี"] },
  { id: "saka", fdId: 99813, name: "Bukayo Saka", nameTh: "บูคาโย ซาก้า", team: "arsenal", league: "epl", pos: "FW", en: ["Saka"], th: ["ซาก้า", "ซาก๊า"] },
  { id: "odegaard", fdId: 7427, name: "Martin Ødegaard", nameTh: "มาร์ติน เออเดอกอร์", team: "arsenal", league: "epl", pos: "MF", en: ["Ødegaard", "Odegaard"], th: ["เออเดอกอร์", "โอเดการ์ด", "เอิเดอกอร์"] },
  { id: "rice", fdId: 8215, name: "Declan Rice", nameTh: "ดีแคลน ไรซ์", team: "arsenal", league: "epl", pos: "MF", en: ["Declan Rice"], th: ["ดีแคลน ไรซ์", "ไรซ์"] },
  { id: "gyokeres", fdId: 8279, name: "Viktor Gyökeres", nameTh: "วิคตอร์ เยิเคเรส", team: "arsenal", league: "epl", pos: "FW", en: ["Gyökeres", "Gyokeres"], th: ["เยิเคเรส", "โยเคเรส", "เจียวเคเรส"] },
  { id: "isak", fdId: 6486, name: "Alexander Isak", nameTh: "อเล็กซานเดอร์ อิซัค", team: "liverpool", league: "epl", pos: "FW", en: ["Isak"], th: ["อิซัค", "อีซัค", "อิซัก"] },
  { id: "wirtz", fdId: 19334, name: "Florian Wirtz", nameTh: "ฟลอเรียน เวิร์ตซ์", team: "liverpool", league: "epl", pos: "MF", en: ["Wirtz"], th: ["เวิร์ตซ์", "เวียร์ตซ์", "เวิร์ทซ์"] },
  { id: "vandijk", fdId: 7869, name: "Virgil van Dijk", nameTh: "เฟอร์จิล ฟาน ไดก์", team: "liverpool", league: "epl", pos: "DF", en: ["van Dijk"], th: ["ฟาน ไดก์", "ฟาน ไดค์", "ฟานไดค์"] },
  { id: "palmer", fdId: 144892, name: "Cole Palmer", nameTh: "โคล พาล์มเมอร์", team: "chelsea", league: "epl", pos: "MF", en: ["Cole Palmer", "Palmer"], th: ["พาล์มเมอร์", "พาลเมอร์"] },
  { id: "caicedo", fdId: 121103, name: "Moisés Caicedo", nameTh: "มอยเซส ไกเซโด", team: "chelsea", league: "epl", pos: "MF", en: ["Caicedo"], th: ["ไกเซโด", "ไคเซโด"] },
  { id: "bruno", fdId: 3257, name: "Bruno Fernandes", nameTh: "บรูโน่ แฟร์นานเดส", team: "manutd", league: "epl", pos: "MF", en: ["Bruno Fernandes"], th: ["บรูโน่ แฟร์นานเดส", "บรูโน แฟร์นานเดส", "แฟร์นานเดส"] },
  { id: "mbeumo", fdId: 8626, name: "Bryan Mbeumo", nameTh: "ไบรอัน เอ็มเบอูโม", team: "manutd", league: "epl", pos: "FW", en: ["Mbeumo"], th: ["เอ็มเบอูโม", "เอ็มเบอโม่", "เอ็มบูโม่"] },
  { id: "sesko", fdId: 124244, name: "Benjamin Šeško", nameTh: "เบนยามิน เชชโก", team: "manutd", league: "epl", pos: "FW", en: ["Šeško", "Sesko"], th: ["เชชโก", "เซสโก้", "เชสโก้"] },
  { id: "xavisimons", fdId: 148289, name: "Xavi Simons", nameTh: "ชาบี ซิมอนส์", team: "spurs", league: "epl", pos: "MF", en: ["Xavi Simons"], th: ["ซิมอนส์", "ชาบี ซิมอนส์"] },
  { id: "garnacho", fdId: 181901, name: "Alejandro Garnacho", nameTh: "อเลฮานโดร การ์นาโช", team: "villa", league: "epl", pos: "FW", en: ["Garnacho"], th: ["การ์นาโช"] },

  // ---------- La Liga ----------
  { id: "mbappe", fdId: 3374, name: "Kylian Mbappé", nameTh: "คิลิยาน เอ็มบัปเป", team: "realmadrid", league: "laliga", pos: "FW", en: ["Mbappé", "Mbappe"], th: ["เอ็มบัปเป", "เอ็มบัปเป้"] },
  { id: "vinicius", fdId: 1556, name: "Vinícius Júnior", nameTh: "วินิซิอุส จูเนียร์", team: "realmadrid", league: "laliga", pos: "FW", en: ["Vinícius", "Vinicius", "Vini Jr"], th: ["วินิซิอุส", "วินิเซียส"] },
  { id: "bellingham", fdId: 125010, name: "Jude Bellingham", nameTh: "จู๊ด เบลลิงแฮม", team: "realmadrid", league: "laliga", pos: "MF", en: ["Jude Bellingham", "Bellingham"], th: ["เบลลิงแฮม"] },
  { id: "valverde", fdId: 96, name: "Federico Valverde", nameTh: "เฟเดริโก บัลเบร์เด", team: "realmadrid", league: "laliga", pos: "MF", en: ["Valverde"], th: ["บัลเบร์เด", "วัลเบร์เด้", "บัลเบร์เด้"] },
  { id: "guler", fdId: 169162, name: "Arda Güler", nameTh: "อาร์ดา กูเลร์", team: "realmadrid", league: "laliga", pos: "MF", en: ["Arda Güler", "Arda Guler", "Güler"], th: ["อาร์ดา กูเลร์", "กูเลร์", "กูแลร์"] },
  { id: "trent", fdId: 7867, name: "Trent Alexander-Arnold", nameTh: "เทรนต์ อเล็กซานเดอร์-อาร์โนลด์", team: "realmadrid", league: "laliga", pos: "DF", en: ["Alexander-Arnold"], th: ["อเล็กซานเดอร์-อาร์โนลด์", "อาร์โนลด์"] },
  { id: "yamal", fdId: 202283, name: "Lamine Yamal", nameTh: "ลามีน ยามาล", team: "barcelona", league: "laliga", pos: "FW", en: ["Yamal"], th: ["ยามาล"] },
  { id: "raphinha", fdId: 37428, name: "Raphinha", nameTh: "ราฟินญา", team: "barcelona", league: "laliga", pos: "FW", en: ["Raphinha"], th: ["ราฟินญา", "ราฟินญ่า"] },
  { id: "pedri", fdId: 133860, name: "Pedri", nameTh: "เปดรี", team: "barcelona", league: "laliga", pos: "MF", en: ["Pedri"], th: ["เปดรี", "เปดรี้"] },
  { id: "rodri", fdId: 3199, name: "Rodri", nameTh: "โรดรี", team: "barcelona", league: "laliga", pos: "MF", en: ["Rodri"], th: ["โรดรี้"] },
  { id: "dejong", fdId: 7559, name: "Frenkie de Jong", nameTh: "เฟรนกี เดอ ยอง", team: "barcelona", league: "laliga", pos: "MF", en: ["Frenkie de Jong", "de Jong"], th: ["เดอ ยอง", "เฟรงกี้ เดอ ยอง"] },
  { id: "gavi", fdId: 171992, name: "Gavi", nameTh: "กาบี", team: "barcelona", league: "laliga", pos: "MF", en: ["Gavi"], th: ["กาบี"] },
  { id: "gordon", fdId: 7848, name: "Anthony Gordon", nameTh: "แอนโทนี กอร์ดอน", team: "barcelona", league: "laliga", pos: "FW", en: ["Anthony Gordon"], th: ["กอร์ดอน"] },
  { id: "alvarez", fdId: 98571, name: "Julián Álvarez", nameTh: "ฆูเลียน อัลบาเรซ", team: "atletico", league: "laliga", pos: "FW", en: ["Julián Álvarez", "Julian Alvarez", "Álvarez"], th: ["อัลบาเรซ", "อัลวาเรซ"] },
  { id: "sorloth", fdId: 8167, name: "Alexander Sørloth", nameTh: "อเล็กซานเดอร์ เซอร์ลอธ", team: "atletico", league: "laliga", pos: "FW", en: ["Sørloth", "Sorloth"], th: ["เซอร์ลอธ", "ซอร์ลอธ"] },
  { id: "koke", fdId: 112, name: "Koke", nameTh: "โกเก้", team: "atletico", league: "laliga", pos: "MF", en: ["Koke"], th: ["โกเก้"] },
];

export const PLAYER_BY_ID = Object.fromEntries(PLAYERS.map((p) => [p.id, p])) as Record<string, Player>;
export const PLAYER_BY_FD_ID = Object.fromEntries(PLAYERS.map((p) => [p.fdId, p])) as Record<number, Player>;

/** Page slug for any football-data.org player: ours by name, everyone else as "fd-<id>". */
export const playerHref = (fdId: number) => `/player/${PLAYER_BY_FD_ID[fdId]?.id ?? `fd-${fdId}`}`;

/** A player from the scorers list who isn't in PLAYERS. */
export function scorerPlayer(row: ScorerRow, league: League, pos: Position): Player {
  const surname = row.player.name.split(" ").at(-1) ?? row.player.name;
  return {
    id: `fd-${row.player.id}`,
    fdId: row.player.id,
    name: row.player.name,
    nameTh: row.player.name,
    team: (row.team.id && TEAM_BY_FD_ID[row.team.id]?.id) || "",
    league,
    pos,
    en: [row.player.name, ...(surname.length > 3 ? [surname] : [])],
    th: [],
    club: { fdId: row.team.id ?? 0, name: row.team.name },
  };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const MATCHERS = PLAYERS.map((p) => ({
  id: p.id,
  en: p.en.map((k) => new RegExp(`(^|[^\\p{L}])${escape(k)}(?=[^\\p{L}]|$)`, "iu")),
  th: p.th,
}));

/** Ids of the players a piece of text mentions. */
export function detectPlayers(text: string): string[] {
  return MATCHERS.filter((m) => m.en.some((re) => re.test(text)) || m.th.some((k) => text.includes(k))).map((m) => m.id);
}

/** Age in whole years on `now`. */
export function ageOn(dateOfBirth: string, now = Date.now()): number {
  const b = new Date(dateOfBirth);
  const d = new Date(now);
  let age = d.getUTCFullYear() - b.getUTCFullYear();
  if (d.getUTCMonth() < b.getUTCMonth() || (d.getUTCMonth() === b.getUTCMonth() && d.getUTCDate() < b.getUTCDate())) age--;
  return age;
}

// ---------- FootyStats ----------
// FootyStats player pages live at /th/players/<country>/<name>. The slug is the
// player's name in lower case without accents; known-by-one-name players use
// their full name there, so those are listed here.
const FOOTYSTATS_NAME: Record<string, string> = {
  vinicius: "vinicius-junior",
  raphinha: "raphinha",
  pedri: "pedri",
  rodri: "rodri",
  gavi: "gavi",
  koke: "koke",
  bruno: "bruno-fernandes",
};
const COUNTRY_SLUG: Record<string, string> = { "Türkiye": "turkey", Turkey: "turkey" };
const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[øØ]/g, "o")
    .replace(/[æÆ]/g, "ae")
    .replace(/ß/g, "ss")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Link to the player's in-depth stats on FootyStats (Thai), or null without a nationality. */
export function footystatsUrl(p: Player, country: string | null | undefined): string | null {
  if (!country) return null;
  return `https://footystats.org/th/players/${COUNTRY_SLUG[country] ?? slug(country)}/${FOOTYSTATS_NAME[p.id] ?? slug(p.name)}`;
}
