"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { timeAgo } from "@/lib/format";
import { isLive, useMatches, useNow, useStored } from "@/lib/stores";
import { TEAM_BY_ID, TEAMS } from "@/lib/teams";
import type { Article, League, NewsResponse, SourceStatus } from "@/lib/types";
import Link from "next/link";
import ArticleCard from "./ArticleCard";
import { Icon, type IconName } from "./Icon";
import Wordmark from "./Wordmark";
import { LiveTicker } from "./LiveBits";
import MyTeam, { ResultsStrip } from "./MyTeam";
import { MatchesPanel, StandingsPanel } from "./SidePanels";

type Tab = "all" | League | "transfer" | "romano" | "fav" | "saved";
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
  // Background polls that failed in a row; the feed shown may be getting old.
  const [pollFails, setPollFails] = useState(0);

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
  // Phones: search hides behind an icon and the theme/notification switches live in a menu.
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, [menuOpen]);
  // The tab row scrolls sideways on phones; fade its edge while more tabs are hidden.
  const [tabsMore, setTabsMore] = useState(false);
  const tabsRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const update = () => setTabsMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    update();
    el.addEventListener("scroll", update, { passive: true });
    new ResizeObserver(update).observe(el);
  }, []);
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

  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(t);
  }, [notice]);

  const toggleNotify = async () => {
    setMenuOpen(false);
    if (notify) return setNotify(false);
    if (!canNotify()) return setNotice("เบราว์เซอร์นี้แจ้งเตือนไม่ได้ ลองเปิดเว็บใน Chrome หรือ Edge หรือติดตั้งเป็นแอปบนหน้าจอโฮม");
    const perm = await Notification.requestPermission();
    if (perm !== "granted")
      return setNotice("เบราว์เซอร์ยังไม่อนุญาตให้แจ้งเตือน กดไอคอนแม่กุญแจข้างแถบที่อยู่ แล้วเปิด “การแจ้งเตือน” จากนั้นกดปุ่มกระดิ่งอีกครั้ง");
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
        setPollFails(0);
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
        else setPollFails((n) => n + 1);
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
  // Language, search and "hide read" apply to every tab, so the tab counts use them too.
  const matchesFilters = useCallback(
    (a: Article, keepRead: boolean) => {
      const needle = q.trim().toLowerCase();
      if (!keepRead && hideRead && readSet.has(a.id)) return false;
      if (lang !== "all" && a.lang !== lang) return false;
      if (needle && !`${a.title} ${a.summary} ${a.source}`.toLowerCase().includes(needle)) return false;
      return true;
    },
    [q, lang, hideRead, readSet],
  );
  const pool = useMemo(() => items.filter((a) => matchesFilters(a, false)), [items, matchesFilters]);
  const savedPool = useMemo(() => saved.filter((a) => matchesFilters(a, true)), [saved, matchesFilters]);
  const inTab = useCallback(
    (a: Article, t: Tab) =>
      t === "epl" || t === "laliga" ? a.league === t : t === "transfer" ? a.transfer : t === "romano" ? !!a.romano : t === "fav" ? a.teams.some((x) => favSet.has(x)) : true,
    [favSet],
  );
  const filtered = useMemo(
    () => (tab === "saved" ? savedPool : pool.filter((a) => inTab(a, tab))),
    [tab, pool, savedPool, inTab],
  );
  const counts = useMemo(() => {
    const c = { saved: savedPool.length } as Record<Tab, number>;
    for (const t of ["all", "epl", "laliga", "transfer", "romano", "fav"] as Tab[]) c[t] = pool.filter((a) => inTab(a, t)).length;
    return c;
  }, [pool, savedPool, inTab]);
  const activeFilters = [q.trim() && `คำค้น “${q.trim()}”`, lang !== "all" && (lang === "th" ? "เฉพาะข่าวไทย" : "เฉพาะข่าวอังกฤษ"), tab !== "saved" && hideRead && "ซ่อนที่อ่านแล้ว"].filter(
    Boolean,
  ) as string[];
  const clearFilters = () => {
    setQ("");
    setSearchOpen(false);
    setLang("all");
    setHideRead(false);
  };
  const unread = useMemo(() => items.filter((a) => !readSet.has(a.id)).length, [items, readSet]);

  const tabs: { id: Tab; label: string; active: string; icon?: IconName }[] = [
    { id: "all", label: "ทั้งหมด", active: "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" },
    { id: "epl", label: "พรีเมียร์ลีก", active: "bg-epl text-white" },
    { id: "laliga", label: "ลาลีกา", active: "bg-liga text-white" },
    { id: "transfer", label: "ซื้อขาย", icon: "transfer", active: "bg-sky-600 text-white" },
    { id: "romano", label: "Fabrizio Romano", active: "bg-emerald-600 text-white" },
    { id: "fav", label: "ทีมโปรด", icon: "star", active: "bg-amber-500 text-white" },
    { id: "saved", label: "บันทึก", icon: "bookmark", active: "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" },
  ];

  const pickMobile = (v: MobileView) => {
    setMobileView(v);
    if (v !== "news") setSide(v);
  };

  const iconBtn =
    "shrink-0 items-center gap-1.5 rounded-full border border-white/15 p-3 text-sm text-white hover:bg-white/10";

  return (
    <div className="min-h-screen pb-16 lg:pb-0">
      {/* ---------- header ---------- */}
      <header className="sticky top-0 z-30 bg-black">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3 sm:gap-3">
          <div className={`items-baseline gap-3 ${searchOpen || q ? "hidden sm:flex" : "flex"}`}>
            <h1>
              <Wordmark className="text-[24px]" />
              <span className="sr-only"> บอลเดลี่</span>
            </h1>
            <nav className="hidden items-center gap-1 self-center lg:flex" aria-label="หน้าอื่น">
              <Link href="/table" className="rounded-full px-3 py-1.5 text-sm font-medium text-zinc-300 hover:bg-white/10 hover:text-white">
                ตารางคะแนน
              </Link>
              <Link href="/players" className="rounded-full px-3 py-1.5 text-sm font-medium text-zinc-300 hover:bg-white/10 hover:text-white">
                นักเตะ
              </Link>
            </nav>
          </div>
          <div className={`relative ml-auto w-full min-w-0 sm:block sm:max-w-xs ${searchOpen || q ? "block" : "hidden"}`}>
            <input
              value={q}
              ref={searchRef}
              onChange={(e) => setQ(e.target.value)}
              placeholder="ค้นหาข่าว เช่น Arsenal, เรอัล…"
              aria-label="ค้นหาข่าว"
              className="w-full rounded-full border border-white/15 bg-white/10 px-4 py-2 pr-8 text-sm text-white outline-none placeholder:text-zinc-400 focus:border-white/40 focus:bg-white/15 focus:ring-2 focus:ring-white/15"
            />
            {q && (
              <button onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white" aria-label="ล้างคำค้น">
                <Icon name="x" />
              </button>
            )}
          </div>
          {searchOpen || q ? (
            <button
              onClick={() => (setQ(""), setSearchOpen(false))}
              className="shrink-0 rounded-full px-2 py-2 text-sm font-medium text-zinc-300 hover:text-white sm:hidden"
            >
              ยกเลิก
            </button>
          ) : (
            <button onClick={() => setSearchOpen(true)} className={`${iconBtn} ml-auto inline-flex sm:hidden`} aria-label="ค้นหาข่าว">
              <Icon name="search" />
            </button>
          )}
          <button
            onClick={() => setShowFav(true)}
            className={`${iconBtn} sm:px-3.5 ${searchOpen || q ? "hidden sm:inline-flex" : "inline-flex"}`}
            title="เลือกทีมโปรด"
            aria-label="เลือกทีมโปรด"
          >
            <Icon name="star" className="h-4 w-4 text-amber-500" />
            <span className="hidden sm:inline">ทีมโปรด</span>
          </button>
          <button
            onClick={toggleNotify}
            className={`${iconBtn} hidden sm:inline-flex ${notify ? "border-[#3ddc84]/60 bg-[#3ddc84]/15 text-[#3ddc84]" : ""}`}
            title={notify ? "ปิดการแจ้งเตือน" : "เปิดการแจ้งเตือนข่าว/ประตูของทีมโปรด"}
            aria-label="การแจ้งเตือน"
          >
            <Icon name={notify ? "bell" : "bellOff"} />
          </button>
          <button onClick={toggleDark} className={`${iconBtn} hidden sm:inline-flex`} aria-label="สลับโหมดมืด">
            <Icon name={dark ? "sun" : "moon"} />
          </button>
          <div ref={menuRef} className={`relative sm:hidden ${searchOpen || q ? "hidden" : ""}`}>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className={`${iconBtn} inline-flex`}
              aria-label="ตั้งค่า"
              aria-expanded={menuOpen}
              aria-haspopup="true"
            >
              <Icon name="more" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-xl border border-zinc-200 bg-white text-sm shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
                <button
                  onClick={toggleNotify}
                  aria-pressed={notify}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800"
                >
                  <Icon name={notify ? "bell" : "bellOff"} className="h-5 w-5 text-zinc-500 dark:text-zinc-400" />
                  <span className="flex-1">แจ้งเตือนข่าวและประตูของทีมโปรด</span>
                  <span className={`text-xs font-semibold ${notify ? "text-pitch-ink" : "text-zinc-500 dark:text-zinc-400"}`}>{notify ? "เปิด" : "ปิด"}</span>
                </button>
                <button
                  onClick={toggleDark}
                  aria-pressed={dark}
                  className="flex w-full items-center gap-3 border-t border-zinc-100 px-4 py-3 text-left hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800"
                >
                  <Icon name={dark ? "moon" : "sun"} className="h-5 w-5 text-zinc-500 dark:text-zinc-400" />
                  <span className="flex-1">โหมดมืด</span>
                  <span className={`text-xs font-semibold ${dark ? "text-pitch-ink" : "text-zinc-500 dark:text-zinc-400"}`}>{dark ? "เปิด" : "ปิด"}</span>
                </button>
              </div>
            )}
          </div>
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
            <div
              ref={tabsRef}
              className={`no-scrollbar flex min-w-0 max-w-full gap-1 overflow-x-auto ${
                tabsMore ? "[mask-image:linear-gradient(to_right,black_80%,transparent)]" : ""
              }`}
              role="group"
              aria-label="หมวดข่าว"
            >
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  aria-pressed={tab === t.id}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                    tab === t.id
                      ? t.active
                      : "bg-white text-zinc-600 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  }`}
                >
                  {t.icon && <Icon name={t.icon} className="-ml-0.5 mr-1 inline h-3.5 w-3.5 align-[-2px]" />}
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

          {tab === "romano" && (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/romano.jpg" alt="Fabrizio Romano" width={48} height={48} className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-emerald-600" />
              <div className="min-w-0 flex-1">
                <p className="font-bold" lang="en">
                  Fabrizio Romano <span className="font-semibold text-emerald-600 dark:text-emerald-400">“Here we go!”</span>
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  ข่าวตลาดซื้อขายวงในจากโรมาโน รวบรวมจากสื่อที่อ้างอิงเขา (X ไม่เปิดให้ดึงโพสต์ฟรี)
                </p>
              </div>
              <a
                href="https://x.com/FabrizioRomano"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex basis-full items-center justify-center gap-1.5 rounded-full bg-black px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-zinc-800 sm:basis-auto dark:bg-white dark:text-black dark:hover:bg-zinc-200"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
                  <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z" />
                </svg>
                ดูโพสต์บน X
              </a>
            </div>
          )}

          <p className="sr-only" aria-live="polite">
            {newCount > 0 ? `มีข่าวใหม่ ${newCount} ข่าว` : ""}
          </p>
          {newCount > 0 && (
            <button
              onClick={showPending}
              className="sticky top-[72px] z-20 mb-3 w-full rounded-xl bg-pitch py-2.5 text-sm font-semibold text-white shadow-lg transition hover:brightness-110"
            >
              <Icon name="arrowUp" className="mr-1.5 inline h-4 w-4 align-[-3px]" />
              มีข่าวใหม่ {newCount} ข่าว · กดเพื่อดู
            </button>
          )}

          {notice && (
            <div role="status" className="mb-3 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="flex-1">{notice}</p>
              <button onClick={() => setNotice(null)} className="shrink-0 font-semibold underline" aria-label="ปิดข้อความ">
                ปิด
              </button>
            </div>
          )}
          {status === "ok" && pollFails >= 3 && (
            <p role="status" className="mb-3 rounded-xl bg-zinc-100 px-3 py-2 text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              เช็กข่าวใหม่ไม่ได้มา {pollFails} นาทีแล้ว อาจเพราะเน็ตหลุด ข่าวที่เห็นอัปเดตล่าสุด {fetchedAt && timeAgo(fetchedAt, now)} · จะลองต่อเองทุก 1 นาที
            </p>
          )}

          {status === "loading" && tab !== "saved" && (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-28 animate-pulse rounded-xl bg-zinc-200/60 dark:bg-zinc-800/60" />
              ))}
            </div>
          )}
          {status === "error" && tab !== "saved" && (
            <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200">
              <p className="font-semibold">โหลดข่าวไม่สำเร็จ</p>
              <p className="mt-0.5">เชื่อมต่อเซิร์ฟเวอร์ของเว็บไม่ได้ เช็กว่าเน็ตยังต่ออยู่ แล้วลองอีกครั้ง</p>
              <button
                onClick={() => (setStatus("loading"), load(true))}
                className="mt-3 rounded-full bg-red-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-red-800"
              >
                ลองอีกครั้ง
              </button>
            </div>
          )}

          {(status === "ok" || tab === "saved") && filtered.length === 0 && (
            <div className="rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:text-zinc-400 dark:border-zinc-700">
              {tab === "fav" && favorites.length === 0 ? (
                <>
                  ยังไม่ได้เลือกทีมโปรด{" "}
                  <button onClick={() => setShowFav(true)} className="font-semibold text-pitch-ink underline">
                    เลือกเลย
                  </button>
                </>
              ) : tab === "saved" && saved.length === 0 ? (
                "ยังไม่มีข่าวที่บันทึกไว้ กด “บันทึก” ใต้ข่าวเพื่อเก็บไว้อ่านทีหลัง"
              ) : activeFilters.length > 0 ? (
                <>
                  <p>ไม่มีข่าวที่ตรงกับ {activeFilters.join(" · ")}</p>
                  <button onClick={clearFilters} className="mt-3 rounded-full border border-zinc-300 px-4 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-600 dark:text-zinc-200 dark:hover:bg-zinc-800">
                    ล้างตัวกรอง
                  </button>
                </>
              ) : (
                <>
                  ยังไม่มีข่าวในหมวดนี้ช่วง 7 วันที่ผ่านมา{" "}
                  <button onClick={() => setTab("all")} className="font-semibold text-pitch-ink underline">
                    ดูข่าวทั้งหมด
                  </button>
                </>
              )}
            </div>
          )}

          <h2 className="sr-only">ข่าว</h2>
          <div className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white empty:hidden dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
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

        </section>

        {/* ---------- sidebar ---------- */}
        <aside
          aria-labelledby="side-heading"
          className={`${mobileView === "news" ? "hidden lg:block" : ""} lg:sticky lg:top-[80px] lg:max-h-[calc(100vh-100px)] lg:self-start lg:overflow-y-auto`}
        >
          <h2 id="side-heading" className="sr-only">
            ผลบอลและตารางคะแนน
          </h2>
          <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-4 hidden gap-4 border-b border-zinc-200 lg:flex dark:border-zinc-800">
              {([
                ["matches", "ผลบอล"],
                ["table", "ตารางคะแนน"],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setSide(id)}
                  aria-pressed={side === id}
                  className={`-mb-px border-b-2 pb-2 text-sm font-semibold ${side === id ? "border-pitch-ink text-pitch-ink" : "border-transparent text-zinc-500 dark:text-zinc-400"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {side === "matches" ? <MatchesPanel /> : <StandingsPanel />}
          </div>
        </aside>
      </main>

      <SiteFooter
        sources={sources}
        unread={unread}
        updated={fetchedAt ? timeAgo(fetchedAt, now) : null}
        year={new Date(now).getFullYear()}
        onClearRead={readIds.length > 0 ? () => setReadIds([]) : undefined}
      />

      {/* ---------- mobile bottom nav ---------- */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-zinc-200 bg-white/95 backdrop-blur lg:hidden dark:border-zinc-800 dark:bg-zinc-950/95">
        {([
          ["news", "news", "ข่าว"],
          ["matches", "clock", "ผลบอล"],
          ["table", "trophy", "ตาราง"],
        ] as const).map(([id, icon, label]) => (
          <button
            key={id}
            onClick={() => pickMobile(id)}
            aria-pressed={mobileView === id}
            className={`relative flex flex-col items-center py-2 text-xs ${mobileView === id ? "font-semibold text-pitch-ink" : "text-zinc-500 dark:text-zinc-400"}`}
          >
            <Icon name={icon} className="mb-0.5 h-5 w-5" />
            {label}
            {id === "news" && newCount > 0 && (
              <span className="absolute right-1/4 top-1 rounded-full bg-red-600 px-1.5 text-[11px] leading-4 text-white">{newCount}</span>
            )}
          </button>
        ))}
        <Link href="/players" className="flex flex-col items-center py-2 text-xs text-zinc-500 dark:text-zinc-400">
          <Icon name="user" className="mb-0.5 h-5 w-5" />
          นักเตะ
        </Link>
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
  // A native modal <dialog>: traps focus, closes on Esc, and returns focus to the opener.
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const d = ref.current;
    if (d && !d.open) d.showModal();
    // The dialog unmounts on close, so hand focus back to whatever opened it.
    return () => opener?.focus();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="fav-title"
      onCancel={(e) => (e.preventDefault(), onClose())}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-0 mt-auto max-h-[85vh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-white p-0 text-zinc-900 backdrop:bg-black/40 sm:m-auto sm:max-w-lg sm:rounded-2xl dark:bg-zinc-900 dark:text-zinc-100"
    >
      <div className="p-5">
        <div className="mb-4 flex items-center">
          <h2 id="fav-title" className="text-lg font-bold">เลือกทีมโปรด</h2>
          <button onClick={onClose} className="ml-auto rounded-full px-2 text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200" aria-label="ปิด">
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        <p className="mb-4 text-sm text-zinc-500 dark:text-zinc-400">
          ผลบอลและข่าวของทีมที่เลือกจะขึ้นบนสุดของหน้าแรก ข่าวของทีมจะมีพื้นสีเหลืองอ่อนและอยู่ในแท็บ “ทีมโปรด” และเปิดแจ้งเตือนได้ (บันทึกไว้ในเบราว์เซอร์นี้)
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
                    aria-pressed={on}
                    className={`rounded-full border px-3 py-1 text-sm transition ${
                      on
                        ? "border-amber-400 bg-amber-50 font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"
                        : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {on && <Icon name="star" filled className="-ml-0.5 mr-1 inline h-3.5 w-3.5 align-[-2px] text-amber-500" />}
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
    </dialog>
  );
}

const SOURCE_GROUPS = [
  { key: "EPL", label: "พรีเมียร์ลีก" },
  { key: "LaLiga", label: "ลาลีกา" },
  { key: "", label: "ข่าวรวม" },
];
const EXPLORE: [string, string][] = [
  ["/table?league=epl", "ตารางพรีเมียร์ลีก"],
  ["/table?league=laliga", "ตารางลาลีกา"],
  ["/players?league=epl", "นักเตะพรีเมียร์ลีก"],
  ["/players?league=laliga", "นักเตะลาลีกา"],
];
const footHead = "mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500";

/** Site footer, in the same black as the header: brand, links, where the news comes from. */
function SiteFooter({
  sources,
  unread,
  updated,
  year,
  onClearRead,
}: {
  sources: SourceStatus[];
  unread: number;
  updated: string | null;
  year: number;
  onClearRead?: () => void;
}) {
  const parsed = sources.map((s) => {
    const m = s.name.match(/^(.*?)\s*\((EPL|LaLiga)\)$/);
    return { ...s, label: m ? m[1] : s.name, group: m ? m[2] : "" };
  });
  const down = sources.filter((s) => !s.ok).length;
  const total = sources.reduce((n, s) => n + s.count, 0);
  return (
    <footer className="mt-10 bg-black text-zinc-300">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-8 pt-10 lg:grid-cols-12 lg:gap-8">
        {/* brand */}
        <div className="lg:col-span-4">
          <Link href="/" aria-label="บอลเดลี่ หน้าแรก">
            <Wordmark className="text-[28px]" />
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-zinc-400">
            ข่าวพรีเมียร์ลีกและลาลีกา รวมจากสื่อไทยและต่างประเทศ ไว้ในหน้าเดียว อัปเดตทุกนาที
          </p>
          {sources.length > 0 && (
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs text-zinc-300">
              <span className={`h-1.5 w-1.5 rounded-full ${down ? "bg-amber-400" : "bg-[#3ddc84]"}`} aria-hidden />
              {down ? `โหลดไม่ได้ ${down} แหล่ง` : "ทุกแหล่งข่าวทำงานปกติ"} · อัปเดต{updated ?? "–"}
            </p>
          )}
        </div>

        {/* links */}
        <nav aria-label="ลิงก์ท้ายเว็บ" className="lg:col-span-2">
          <h2 className={footHead}>สำรวจ</h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm lg:grid-cols-1">
            {EXPLORE.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="text-zinc-300 hover:text-white hover:underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* sources */}
        {sources.length > 0 && (
          <section aria-labelledby="sources-heading" className="lg:col-span-6">
            <h2 id="sources-heading" className={footHead}>
              แหล่งข่าว <span className="normal-case tracking-normal text-zinc-500">· {total} ข่าวใน 7 วัน</span>
            </h2>
            <div className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">
              {SOURCE_GROUPS.map((g) => {
                const list = parsed.filter((s) => s.group === g.key);
                if (list.length === 0) return null;
                return (
                  <div key={g.key}>
                    <h3 className="mb-2 text-xs font-semibold text-white">{g.label}</h3>
                    <ul className="space-y-1.5 text-sm">
                      {list.map((s) => (
                        <li key={s.name} title={s.error} className="flex items-baseline gap-2">
                          <span className={`min-w-0 truncate ${s.ok ? "text-zinc-300" : "text-amber-400"}`}>{s.label}</span>
                          <span className="ml-auto shrink-0 text-xs tabular-nums text-zinc-500">{s.ok ? s.count : "โหลดไม่ได้"}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-zinc-500 sm:flex-row sm:items-center sm:gap-4">
          <p>
            © {year} BallDaily · ลิขสิทธิ์ข่าวเป็นของสำนักข่าวต้นทาง กดที่ข่าวเพื่ออ่านฉบับเต็ม · ผลบอลและตารางจาก football-data.org
          </p>
          <p className="flex shrink-0 items-center gap-3 sm:ml-auto">
            <span>ยังไม่ได้อ่าน {unread} ข่าว</span>
            {onClearRead && (
              <button onClick={onClearRead} className="underline hover:text-white">
                ล้างประวัติการอ่าน
              </button>
            )}
          </p>
        </div>
      </div>
    </footer>
  );
}
