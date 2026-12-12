"use client";

import { ArrowRight, Clipboard, Link2, Loader2, TriangleAlert, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { LoadingCard } from "@/components/loading-card";
import { SummaryCard } from "@/components/summary-card";
import { Button } from "@/components/ui/button";
import { summarize, type SummaryResult } from "@/lib/api";
import { rememberSummary, useRecent } from "@/lib/recent";

const EXAMPLES = [
  { label: "How to Do Great Work", site: "paulgraham.com", url: "https://www.paulgraham.com/greatwork.html" },
  { label: "Large language model", site: "wikipedia.org", url: "https://en.wikipedia.org/wiki/Large_language_model" },
  { label: "The Bitter Lesson", site: "incompleteideas.net", url: "http://www.incompleteideas.net/IncIdeas/BitterLesson.html" },
  { label: "Intro to Large Language Models", site: "youtube.com · video", url: "https://www.youtube.com/watch?v=zjkBMFhNj_g" },
];
export interface SummariserHandle { reset: () => void; show: (r: SummaryResult) => void }

export const Summariser = forwardRef<SummariserHandle, { onActiveChange?: (url?: string) => void }>(function Summariser({ onActiveChange }, ref) {
  const [url, setUrl] = useState("");
  const [loadingUrl, setLoadingUrl] = useState<string | null>(null);
  const [result, setResult] = useState<SummaryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recent = useRecent();
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const reset = () => { abortRef.current?.abort(); setResult(null); setError(null); setUrl(""); inputRef.current?.focus(); };
  const showOnSmallScreens = () => {
    if (window.matchMedia("(max-width: 1023px)").matches) setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  useImperativeHandle(ref, () => ({
    reset,
    show: (r: SummaryResult) => { abortRef.current?.abort(); setResult({ ...r, cached: true }); setError(null); setUrl(r.page.url); showOnSmallScreens(); },
  }));

  useEffect(() => { onActiveChange?.(result?.page.url); }, [result, onActiveChange]);

  const run = async (target = url) => {
    const value = target.trim();
    if (!value || loadingUrl) return;
    setUrl(value);
    setError(null);
    setResult(null);
    setLoadingUrl(value);
    showOnSmallScreens();
    abortRef.current = new AbortController();
    try {
      const r = await summarize(value, abortRef.current.signal);
      setResult(r);
      rememberSummary({ ...r, savedAt: Date.now() } as SummaryResult, recent);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
    } finally {
      setLoadingUrl(null);
    }
  };

  const paste = async () => {
    try { const t = await navigator.clipboard.readText(); if (t) setUrl(t.trim()); } catch { /* permission denied */ }
    inputRef.current?.focus();
  };

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[400px_1fr] lg:gap-8">
      {/* Left: the link */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-3xl border bg-card p-6 shadow-[0_18px_40px_-28px_rgba(0,0,0,0.35)]">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-medium text-brand">
            <span className="size-1.5 rounded-full bg-brand" /> AI page summaries
          </p>
          <h1 className="font-heading text-[42px] leading-[1.02] tracking-tight">
            Read less, <em className="text-brand">know more.</em>
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Paste any article or web page and get the gist in seconds.</p>

          <form onSubmit={(e) => { e.preventDefault(); run(); }} className="mt-6 space-y-2.5">
            <label htmlFor="url" className="text-xs font-medium text-muted-foreground">Web page link</label>
            <div className="flex items-center gap-2 rounded-2xl border bg-background px-3 transition-shadow focus-within:border-brand/60 focus-within:shadow-[0_0_0_4px_color-mix(in_oklch,var(--brand)_14%,transparent)]">
              <Link2 className="size-4 shrink-0 text-muted-foreground" />
              <input
                id="url"
                ref={inputRef}
                autoFocus
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/article"
                inputMode="url"
                spellCheck={false}
                disabled={!!loadingUrl}
                className="h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground/60 disabled:opacity-60"
              />
              {url && !loadingUrl && (
                <button type="button" aria-label="Clear" onClick={() => { setUrl(""); inputRef.current?.focus(); }} className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></button>
              )}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={paste} disabled={!!loadingUrl} className="h-11 rounded-xl px-4"><Clipboard /> Paste</Button>
              {loadingUrl ? (
                <Button type="button" variant="secondary" onClick={() => abortRef.current?.abort()} className="h-11 flex-1 rounded-xl">
                  <Loader2 className="animate-spin" /> Cancel
                </Button>
              ) : (
                <Button type="submit" disabled={!url.trim()} className="h-11 flex-1 rounded-xl bg-brand text-[15px] text-white hover:bg-brand/90">
                  Summarize <ArrowRight />
                </Button>
              )}
            </div>
          </form>

          <div className="mt-6">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Or try one</p>
            <div className="space-y-1.5">
              {EXAMPLES.map((ex) => (
                <button key={ex.url} type="button" disabled={!!loadingUrl} onClick={() => run(ex.url)}
                  className="group flex w-full items-center justify-between rounded-xl border bg-background/60 px-3 py-2 text-left transition-colors hover:border-brand/40 disabled:opacity-50">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{ex.label}</span>
                    <span className="block text-[11px] text-muted-foreground">{ex.site}</span>
                  </span>
                  <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand" />
                </button>
              ))}
            </div>
          </div>
        </div>

      </aside>

      {/* Right: the view */}
      <div ref={resultRef} className="min-w-0 scroll-mt-24">
        <AnimatePresence mode="wait">
          {loadingUrl ? (
            <LoadingCard key="loading" url={loadingUrl} />
          ) : error ? (
            <motion.div key="error" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              role="alert" className="flex items-start gap-3 rounded-3xl border border-destructive/25 bg-destructive/5 p-5 text-sm">
              <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
              <div className="flex-1">
                <p className="font-medium text-foreground">Couldn&apos;t summarise that link</p>
                <p className="mt-1 text-muted-foreground">{error}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => run()}>Try again</Button>
            </motion.div>
          ) : result ? (
            <SummaryCard key={result.page.url} result={result} onReset={reset} />
          ) : (
            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full">
              <EmptyState />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
});
