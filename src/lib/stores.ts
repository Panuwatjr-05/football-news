"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { ApiError, Match } from "./types";

// ---------- localStorage-backed state shared by every component ----------

const cache = new Map<string, unknown>();
const listeners = new Map<string, Set<() => void>>();

function read<T>(key: string, initial: T): T {
  if (!cache.has(key)) {
    let v: T = initial;
    try {
      const raw = localStorage.getItem(key);
      if (raw) v = JSON.parse(raw) as T;
    } catch {}
    cache.set(key, v);
  }
  return cache.get(key) as T;
}

function emit(key: string) {
  listeners.get(key)?.forEach((l) => l());
}

// Keep tabs in sync (e.g. favorites changed on the team page in another tab).
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key && cache.has(e.key)) {
      cache.delete(e.key);
      emit(e.key);
    }
  });
}

export function useStored<T>(key: string, initial: T) {
  const subscribe = useCallback(
    (l: () => void) => {
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key)!.add(l);
      return () => listeners.get(key)!.delete(l);
    },
    [key],
  );
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, initial),
    () => initial,
  );
  const set = useCallback(
    (v: T | ((prev: T) => T)) => {
      const next = typeof v === "function" ? (v as (p: T) => T)(read(key, initial)) : v;
      cache.set(key, next);
      localStorage.setItem(key, JSON.stringify(next));
      emit(key);
    },
    // `initial` is only a fallback for the first read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return [value, set] as const;
}

// ---------- live matches, polled once per minute for the whole page ----------

type MatchesState = { matches: Match[] } | ApiError | null;
let matchesState: MatchesState = null;
const matchListeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

async function loadMatches() {
  try {
    const next: MatchesState = await fetch("/api/matches").then((r) => r.json());
    // Keep the last good list if this poll failed.
    if (!("error" in (next ?? {})) || !matchesState || "error" in matchesState) matchesState = next;
  } catch {
    if (!matchesState) matchesState = { error: "upstream" };
  }
  matchListeners.forEach((l) => l());
}

function subscribeMatches(l: () => void) {
  matchListeners.add(l);
  if (matchListeners.size === 1) {
    loadMatches();
    timer = setInterval(loadMatches, 60_000);
  }
  return () => {
    matchListeners.delete(l);
    if (matchListeners.size === 0) clearInterval(timer);
  };
}

export function useMatches(): MatchesState {
  return useSyncExternalStore(subscribeMatches, () => matchesState, () => null);
}

export const isLive = (m: Match) => m.status === "IN_PLAY" || m.status === "PAUSED";
export const isUpcoming = (m: Match) => m.status === "SCHEDULED" || m.status === "TIMED";

// ---------- a shared clock that ticks every 30 s (for "x minutes ago", countdowns) ----------

let nowValue = Date.now();
const clockListeners = new Set<() => void>();
let clock: ReturnType<typeof setInterval> | undefined;

function subscribeClock(l: () => void) {
  clockListeners.add(l);
  if (clockListeners.size === 1) {
    nowValue = Date.now();
    clock = setInterval(() => {
      nowValue = Date.now();
      clockListeners.forEach((f) => f());
    }, 30_000);
  }
  return () => {
    clockListeners.delete(l);
    if (clockListeners.size === 0) clearInterval(clock);
  };
}

export function useNow(): number {
  return useSyncExternalStore(subscribeClock, () => nowValue, () => nowValue);
}

// ---------- one team's matches in every competition (cups included), polled once per minute ----------

type TeamMatchesState = { matches: Match[] } | ApiError | null;
const teamState = new Map<string, TeamMatchesState>();
const teamListeners = new Map<string, Set<() => void>>();
const teamTimers = new Map<string, ReturnType<typeof setInterval>>();

async function loadTeam(id: string) {
  try {
    const next: TeamMatchesState = await fetch(`/api/team/${id}`).then((r) => r.json());
    const prev = teamState.get(id);
    // Keep the last good list if this poll failed.
    if (!("error" in (next ?? {})) || !prev || "error" in prev) teamState.set(id, next);
  } catch {
    if (!teamState.get(id)) teamState.set(id, { error: "upstream" });
  }
  teamListeners.get(id)?.forEach((l) => l());
}

function subscribeTeam(id: string, l: () => void) {
  if (!teamListeners.has(id)) teamListeners.set(id, new Set());
  const set = teamListeners.get(id)!;
  set.add(l);
  if (set.size === 1) {
    loadTeam(id);
    teamTimers.set(id, setInterval(() => loadTeam(id), 60_000));
  }
  return () => {
    set.delete(l);
    if (set.size === 0) clearInterval(teamTimers.get(id));
  };
}

const noTeam = () => () => {};

/** Matches of one team (league and cups). `null` while loading or when `id` is null. */
export function useTeamMatches(id: string | null): TeamMatchesState {
  const subscribe = useCallback((l: () => void) => (id ? subscribeTeam(id, l) : noTeam()), [id]);
  return useSyncExternalStore(
    subscribe,
    () => (id ? (teamState.get(id) ?? null) : null),
    () => null,
  );
}
