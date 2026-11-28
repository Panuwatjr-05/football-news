"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { timeAgo } from "@/lib/format";
import { isLive, useMatches, useNow, useStored } from "@/lib/stores";
import { TEAM_BY_ID, TEAMS } from "@/lib/teams";
import type { Article, League, NewsResponse, SourceStatus } from "@/lib/types";
import ArticleCard from "./ArticleCard";
import { LiveTicker } from "./LiveBits";
import MyTeam, { ResultsStrip } from "./MyTeam";
import { MatchesPanel, StandingsPanel } from "./SidePanels";

type Tab = "all" | League | "transfer" | "fav" | "saved";
type LangFilter = "all" | "th" | "en";
type Side = "matches" | "table";
type MobileView = "news" | Side;

const POLL_MS = 60_000;
const PAGE = 40;
const BASE_TITLE = "บอลเดลี่ · ข่าวพรีเมียร์ลีก & ลาลีกา";

const canNotify = () => typeof window !== "undefined" && "Notification" in window;

export default function NewsApp() {
  const [items, setItems] = useState<Article[]>([]);
  const [pending, setPending] = useState<Article[] | null>(null);
  const [newCount, setNewCount] = useState(0);
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());
  const [sources, setSources] = useState<SourceStatus[]>([]);
  const [fetchedAt, setFetchedAt] = useState<string>("");
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");

  const [tab, setTabRaw] = useState<Tab>("all");
  const [lang, setLangRaw] = useStored<LangFilter>("lang", "all");
  const [q, setQRaw] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [favorites, setFavorites] = useStored<string[]>("favorites", []);
  const [readIds, setReadIds] = useStored<string[]>("read", []);
  const [saved, setSaved] = useStored<Article[]>("saved", []);
  const [hideRead, setHideRead] = useStored<boolean>("hideRead", false);
  const [notify, setNotify] = useStored<boolean>("notify", false);
  const [showFav, setShowFav] = useState(false);
  const [side, setSide] = useState<Side>("matches");
  const [mobileView, setMobileView] = useState<MobileView>("news");
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const now = useNow();
  const matches = useMatches();

  // Changing a filter starts the list from the top again.
  const setTab = (v: Tab) => (setTabRaw(v), setLimit(PAGE));
  const setLang = (v: LangFilter) => (setLangRaw(v), setLimit(PAGE));
  const setQ = (v: string) => (setQRaw(v), setLimit(PAGE));

  const favSet = useMemo(() => new Set(favorites), [favorites]);
  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const savedSet = useMemo(() => new Set(saved.map((a) => a.id)), [saved]);

  // ---- notifications ----
  // Read inside polling callbacks, so keep the latest values in refs.
  const notifyRef = useRef(notify);
  const favRef = useRef(favSet);
  useEffect(() => {
    notifyRef.current = notify;
    favRef.current = favSet;
  }, [notify, favSet]);

  const push = useCallback((title: string, body: string, url?: string) => {
    if (!notifyRef.current || !canNotify() || Notification.permission !== "granted") return;
    const n = new Notification(title, { body, icon: "/favicon.ico", tag: url ?? title });
    if (url)
      n.onclick = () => {
        window.open(url, "_blank", "noopener");
        n.close();
      };
  }, []);

  const toggleNotify = async () => {
    if (notify) return setNotify(false);
    if (!canNotify()) return alert("เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน");
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return alert("เบราว์เซอร์ไม่อนุญาตการแจ้งเตือน ลองเปิดสิทธิ์ในการตั้งค่าเว็บไซต์");
    setNotify(true);
    new Notification("🔔 เปิดการแจ้งเตือนแล้ว", {
      body: favorites.length
        ? "จะแจ้งเมื่อทีมโปรดมีข่าวใหม่หรือยิงประตู (ต้องเปิดเว็บค้างไว้)"
        : "อย่าลืมเลือกทีมโปรด แล้วจะแจ้งเมื่อมีข่าวหรือยิงประตู",
    });
  };

  // Goal alerts: compare each favorite-team match's score with the previous poll.
  const prevScores = useRef<Map<number, string> | null>(null);
  useEffect(() => {
    if (!matches || "error" in matches) return;
    const favFd = new Set(favorites.map((id) => TEAM_BY_ID[id]?.fdId));
    const next = new Map<number, string>();
    for (const m of matches.matches) {
      const sc = `${m.homeScore ?? 0}-${m.awayScore ?? 0}`;
      next.set(m.id, sc);
      const prev = prevScores.current?.get(m.id);
      const ours = favFd.has(m.home.id ?? -1) || favFd.has(m.away.id ?? -1);
      if (ours && isLive(m) && prev !== undefined && prev !== sc) {
        push(`⚽ ประตู! ${m.home.name} ${m.homeScore ?? 0}–${m.awayScore ?? 0} ${m.away.name}`, m.competition);
      }
    }
    prevScores.current = next;
  }, [matches, favorites, push]);

  // ---- news loading ----
  const knownIds = useRef<Set<string>>(new Set());

  const load = useCallback(
    async (initial: boolean) => {
      try {
        const res = await fetch("/api/news", { cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const data: NewsResponse = await res.json();
        setSources(data.sources);
        setFetchedAt(data.fetchedAt);
        setStatus("ok");
        if (initial || knownIds.current.size === 0) {
          knownIds.current = new Set(data.items.map((a) => a.id));
          setItems(data.items);
          return;
        }
        const fresh = data.items.filter((a) => !knownIds.current.has(a.id));
        if (fresh.length > 0) {
          setPending(data.items);
          setNewCount(fresh.length);
          fresh
            .filter((a) => a.teams.some((t) => favRef.current.has(t)))
            .slice(0, 3)
            .forEach((a) => push(`⭐ ${a.breaking ? "ข่าวด่วน" : "ข่าวใหม่"}: ${a.source}`, a.title, a.url));
        }
      } catch {
        if (initial) setStatus("error");
      }
    },
    [push],
  );

  useEffect(() => {
    // State is only set after the fetch resolves, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(true);
    const poll = setInterval(() => load(false), POLL_MS);
    return () => clearInterval(poll);
  }, [load]);

  const showPending = () => {
    if (!pending) return;
    const fresh = pending.filter((a) => !knownIds.current.has(a.id)).map((a) => a.id);
    knownIds.current = new Set(pending.map((a) => a.id));
    setFreshIds(new Set(fresh));
    setItems(pending);
    setPending(null);
    setNewCount(0);
    setTab("all");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    document.title = newCount > 0 ? `(${newCount}) ${BASE_TITLE}` : BASE_TITLE;
  }, [newCount]);

  // ---- read / saved ----
  const markRead = (a: Article) => setReadIds((prev) => (prev.includes(a.id) ? prev : [a.id, ...prev].slice(0, 2000)));
  const toggleSave = (a: Article) =>
    setSaved((prev) => (prev.some((s) => s.id === a.id) ? prev.filter((s) => s.id !== a.id) : [a, ...prev]));

  // ---- theme ----
  const toggleDark = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  };

  // ---- filtering ----
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const base = tab === "saved" ? saved : items;
    return base.filter((a) => {
      if ((tab === "epl" || tab === "laliga") && a.league !== tab) return false;
      if (tab === "transfer" && !a.transfer) return false;
      if (tab === "fav" && !a.teams.some((t) => favSet.has(t))) return false;
      if (tab !== "saved" && hideRead && readSet.has(a.id)) return false;
      if (lang !== "all" && a.lang !== lang) return false;
      if (needle && !`${a.title} ${a.summary} ${a.source}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [items, saved, tab, lang, q, favSet, readSet, hideRead]);

  const counts: Record<Tab, number> = useMemo(
    () => ({
      all: items.length,
      epl: items.filter((a) => a.league === "epl").length,
      laliga: items.filter((a) => a.league === "laliga").length,
      transfer: items.filter((a) => a.transfer).length,
      fav: items.filter((a) => a.teams.some((t) => favSet.has(t))).length,
      saved: saved.length,
    }),
    [items, saved, favSet],
  );
  const unread = useMemo(() => items.filter((a) => !readSet.has(a.id)).length, [items, readSet]);

  const tabs: { id: Tab; label: string; active: string }[] = [
    { id: "all", label: "ทั้งหมด", active: "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" },
    { id: "epl", label: "พรีเมียร์ลีก", active: "bg-epl text-white" },
    { id: "laliga", label: "ลาลีกา", active: "bg-liga text-white" },
    { id: "transfer", label: "🔄 ซื้อขาย", active: "bg-sky-600 text-white" },
    { id: "fav", label: "⭐ ทีมโปรด", active: "bg-amber-500 text-white" },
    { id: "saved", label: "🔖 บันทึก", active: "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" },
  ];

  const pickMobile = (v: MobileView) => {
    setMobileView(v);
    if (v !== "news") setSide(v);
  };

  const iconBtn =
    "shrink-0 rounded-full border border-zinc-200 px-3 py-2 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";

  return (
    <div className="min-h-screen pb-16 lg:pb-0">
      {/* ---------- header ---------- */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/85 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl">⚽</span>
            <div className="leading-tight">
              <h1 className="whitespace-nowrap text-lg font-bold leading-tight sm:text-[22px]">บอลเดลี่</h1>
              <p className="hidden text-xs text-zinc-500 sm:block">EPL & LaLiga · อัปเดตอัตโนมัติ</p>
            </div>
          </div>
          <div className="relative ml-auto w-full min-w-0 max-w-xs">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ค้นหาข่าว เช่น Arsenal, เรอัล…"
              className="w-full rounded-full border border-zinc-200 bg-zinc-50 px-4 py-2 pr-8 text-sm outline-none focus:border-pitch focus:ring-2 focus:ring-pitch/20 dark:border-zinc-700 dark:bg-zinc-900"
            />
            {q && (
              <button onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600" aria-label="ล้างคำค้น">
                ✕
              </button>
            )}
          </div>
          <button onClick={() => setShowFav(true)} className={iconBtn} title="เลือกทีมโปรด">
            ⭐<span className="ml-1 hidden sm:inline">ทีมโปรด</span>
          </button>
          <button
            onClick={toggleNotify}
            className={`${iconBtn} ${notify ? "border-pitch bg-pitch/10" : ""}`}
            title={notify ? "ปิดการแจ้งเตือน" : "เปิดการแจ้งเตือนข่าว/ประตูของทีมโปรด"}
            aria-label="การแจ้งเตือน"
          >
            {notify ? "🔔" : "🔕"}
          </button>
          <button onClick={toggleDark} className={iconBtn} aria-label="สลับโหมดมืด">
            {dark ? "☀️" : "🌙"}
          </button>
        </div>
        <LiveTicker />
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ---------- news column ---------- */}
        <section className={`min-w-0 ${mobileView === "news" ? "" : "hidden lg:block"}`}>
          {(tab === "all" || tab === "fav") && !q && (
            <>
              <MyTeam favorites={favorites} items={items} onOpen={markRead} onPickTeam={() => setShowFav(true)} />
              <ResultsStrip exclude={favorites} onMore={() => pickMobile("matches")} />
            </>
          )}

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="no-scrollbar flex min-w-0 max-w-full gap-1 overflow-x-auto">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                    tab === t.id
                      ? t.active
                      : "bg-white text-zinc-600 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  }`}
                >
                  {t.label}
                  <span className="ml-1.5 text-xs opacity-60">{counts[t.id]}</span>
                </button>
              ))}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                <input type="checkbox" checked={hideRead} onChange={(e) => setHideRead(e.target.checked)} className="accent-pitch" />
                ซ่อนที่อ่านแล้ว
              </label>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as LangFilter)}
                className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                aria-label="ภาษา"
              >
                <option value="all">ทุกภาษา</option>
                <option value="th">🇹🇭 ไทย</option>
                <option value="en">🇬🇧 English</option>
              </select>
            </div>
          </div>

          {newCount > 0 && (
            <button
              onClick={showPending}
              className="sticky top-[72px] z-20 mb-3 w-full rounded-xl bg-pitch py-2.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110"
            >
              ↑ มีข่าวใหม่ {newCount} ข่าว · กดเพื่อดู
            </button>
          )}

          {status === "loading" && tab !== "saved" && (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-28 animate-pulse rounded-xl bg-zinc-200/60 dark:bg-zinc-800/60" />
              ))}
            </div>
          )}
          {status === "error" && tab !== "saved" && (
            <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
              โหลดข่าวไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้ง
            </div>
          )}

          {(status === "ok" || tab === "saved") && filtered.length === 0 && (
            <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">
              {tab === "fav" && favorites.length === 0 ? (
                <>
                  ยังไม่ได้เลือกทีมโปรด{" "}
                  <button onClick={() => setShowFav(true)} className="font-semibold text-pitch underline">
                    เลือกเลย
                  </button>
                </>
              ) : tab === "saved" && saved.length === 0 ? (
                "ยังไม่มีข่าวที่บันทึกไว้ กด 🔖 ที่มุมการ์ดข่าวเพื่อเก็บไว้อ่านทีหลัง"
              ) : (
                "ไม่พบข่าวที่ตรงกับตัวกรอง"
              )}
            </div>
          )}

          <div className="space-y-3">
            {filtered.slice(0, limit).map((a) => (
              <ArticleCard
                key={a.id}
                a={a}
                now={now}
                isNew={freshIds.has(a.id)}
                favorite={a.teams.some((t) => favSet.has(t))}
                read={tab !== "saved" && readSet.has(a.id)}
                saved={savedSet.has(a.id)}
                onOpen={markRead}
                onToggleSave={toggleSave}
              />
            ))}
          </div>

          {filtered.length > limit && (
            <button
              onClick={() => setLimit((l) => l + PAGE)}
              className="mt-4 w-full rounded-xl border border-zinc-200 bg-white py-2.5 text-sm font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
            >
              โหลดเพิ่ม ({filtered.length - limit} ข่าว)
            </button>
          )}

          {sources.length > 0 && (
            <footer className="mt-8 border-t border-zinc-200 pt-4 text-xs text-zinc-500 dark:border-zinc-800">
              <p className="mb-1">
                ยังไม่ได้อ่าน {unread} ข่าว · อัปเดตล่าสุด {fetchedAt && timeAgo(fetchedAt, now)} · เช็กข่าวใหม่ทุก 1 นาที ·
                กดที่ข่าวเพื่ออ่านฉบับเต็มที่เว็บต้นทาง
                {readIds.length > 0 && (
                  <>
                    {" · "}
                    <button onClick={() => setReadIds([])} className="underline hover:text-zinc-700">
                      ล้างประวัติการอ่าน
                    </button>
                  </>
                )}
              </p>
              <p className="flex flex-wrap gap-x-3 gap-y-1">
                {sources.map((s, i) => (
                  <span key={i} title={s.error}>
                    {s.ok ? "✅" : "⚠️"} {s.name} ({s.count})
                  </span>
                ))}
              </p>
            </footer>
          )}
        </section>

        {/* ---------- sidebar ---------- */}
        <aside className={`${mobileView === "news" ? "hidden lg:block" : ""} lg:sticky lg:top-[80px] lg:max-h-[calc(100vh-100px)] lg:self-start lg:overflow-y-auto`}>
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-4 hidden gap-4 border-b border-zinc-200 lg:flex dark:border-zinc-800">
              {([
                ["matches", "ผลบอล"],
                ["table", "ตารางคะแนน"],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setSide(id)}
                  className={`-mb-px border-b-2 pb-2 text-sm font-semibold ${side === id ? "border-pitch text-pitch" : "border-transparent text-zinc-500"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {side === "matches" ? <MatchesPanel /> : <StandingsPanel />}
          </div>
        </aside>
      </main>

      {/* ---------- mobile bottom nav ---------- */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-zinc-200 bg-white/95 backdrop-blur lg:hidden dark:border-zinc-800 dark:bg-zinc-950/95">
        {([
          ["news", "📰", "ข่าว"],
          ["matches", "⏱️", "ผลบอล"],
          ["table", "🏆", "ตาราง"],
        ] as const).map(([id, icon, label]) => (
          <button
            key={id}
            onClick={() => pickMobile(id)}
            className={`relative flex flex-col items-center py-2 text-xs ${mobileView === id ? "font-semibold text-pitch" : "text-zinc-500"}`}
          >
            <span className="text-lg">{icon}</span>
            {label}
            {id === "news" && newCount > 0 && (
              <span className="absolute right-1/4 top-1 rounded-full bg-red-600 px-1.5 text-[11px] leading-4 text-white">{newCount}</span>
            )}
          </button>
        ))}
      </nav>

      {showFav && <FavoritesDialog favorites={favorites} setFavorites={setFavorites} onClose={() => setShowFav(false)} />}
    </div>
  );
}

export function FavoritesDialog({
  favorites,
  setFavorites,
  onClose,
}: {
  favorites: string[];
  setFavorites: (v: string[]) => void;
  onClose: () => void;
}) {
  const favSet = new Set(favorites);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl dark:bg-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center">
          <h2 className="text-lg font-bold">⭐ เลือกทีมโปรด</h2>
          <button onClick={onClose} className="ml-auto rounded-full px-2 text-zinc-400 hover:text-zinc-700" aria-label="ปิด">
            ✕
          </button>
        </div>
        <p className="mb-4 text-sm text-zinc-500">
          ข่าวของทีมที่เลือกจะมีกรอบสีทอง อยู่ในแท็บ “ทีมโปรด” มีนับถอยหลังแมตช์ถัดไป และแจ้งเตือนได้ (บันทึกไว้ในเบราว์เซอร์นี้)
        </p>
        {(["epl", "laliga"] as League[]).map((l) => (
          <div key={l} className="mb-4">
            <h3 className="mb-2 text-sm font-semibold">{l === "epl" ? "พรีเมียร์ลีก" : "ลาลีกา"}</h3>
            <div className="flex flex-wrap gap-2">
              {TEAMS.filter((t) => t.league === l).map((t) => {
                const on = favSet.has(t.id);
                return (
                  <button
                    key={t.id}
                    onClick={() => setFavorites(on ? favorites.filter((f) => f !== t.id) : [...favorites, t.id])}
                    className={`rounded-full border px-3 py-1 text-sm transition ${
                      on
                        ? "border-amber-400 bg-amber-50 font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"
                        : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {on ? "★ " : ""}
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <button onClick={onClose} className="w-full rounded-xl bg-pitch py-2.5 font-semibold text-white">
          เสร็จ
        </button>
      </div>
    </div>
  );
}
