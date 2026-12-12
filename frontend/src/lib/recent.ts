"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { SummaryResult } from "@/lib/api";

const KEY = "url-summariser:recent";
const EVENT = "url-summariser:recent-changed";

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => { window.removeEventListener("storage", cb); window.removeEventListener(EVENT, cb); };
};

export function saveRecent(items: SummaryResult[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(EVENT));
}

/** Recent summaries kept in this browser only (localStorage). */
export function useRecent(): SummaryResult[] {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) ?? "[]", () => "[]");
  return useMemo(() => { try { return JSON.parse(raw) as SummaryResult[]; } catch { return []; } }, [raw]);
}

export function rememberSummary(r: SummaryResult, current: SummaryResult[]) {
  saveRecent([r, ...current.filter((x) => x.page.url !== r.page.url)].slice(0, 10));
}
