"use client";

import { ArrowUpRight, BookOpen, Captions, Check, Clock, Copy, Download, FileText, PlayCircle, Sparkles, Users, Zap } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { readMinutes, toMarkdown, type SummaryResult } from "@/lib/api";

const item = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } };

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "summary";

function MarkdownView({ md }: { md: string }) {
  const lines = md.split("\n");
  return (
    <div className="overflow-hidden rounded-2xl border bg-muted/40">
      <div className="flex items-center gap-2 border-b bg-card/60 px-4 py-2 text-xs text-muted-foreground">
        <FileText className="size-3.5" /> summary.md
        <span className="ml-auto font-mono">{lines.length} lines</span>
      </div>
      <pre className="max-h-[560px] overflow-auto py-3 font-mono text-[13px] leading-6">
        {lines.map((l, i) => (
          <div key={i} className="flex px-4 hover:bg-foreground/[0.03]">
            <span className="w-8 shrink-0 select-none pr-4 text-right text-muted-foreground/50">{i + 1}</span>
            <span className={`whitespace-pre-wrap break-words ${l.startsWith("# ") ? "font-semibold text-foreground" : l.startsWith("## ") ? "font-semibold text-brand" : l.startsWith("- ") ? "text-foreground" : "text-muted-foreground"}`}>
              {l.startsWith("- ") ? <><span className="text-brand">-</span>{l.slice(1)}</> : l || " "}
            </span>
          </div>
        ))}
      </pre>
    </div>
  );
}

export function SummaryCard({ result, onReset }: { result: SummaryResult; onReset: () => void }) {
  const { page, summary } = result;
  const [copied, setCopied] = useState(false);
  const md = toMarkdown(result);
  const mins = readMinutes(page.words);

  const copy = async () => {
    await navigator.clipboard.writeText(md);
    setCopied(true);
    toast.success("Copied as Markdown");
    setTimeout(() => setCopied(false), 1800);
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = `${slug(page.title)}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden rounded-3xl border bg-card shadow-[0_18px_40px_-28px_rgba(0,0,0,0.35)]">
      {/* Header */}
      <div className="px-6 pb-5 pt-6 md:px-8">
        <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={page.favicon} alt="" className="size-4 rounded-sm" />
          <span className="truncate">{page.site}</span>
          {page.byline && <><span className="text-border">/</span><span className="truncate">{page.byline}</span></>}
        </div>
        <h2 className="font-heading text-[26px] leading-[1.1] tracking-tight md:text-[28px]">{page.title}</h2>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
          {page.kind === "video" ? (
            <>
              <span className="flex items-center gap-1.5"><PlayCircle className="size-3.5" />{page.minutes ? `${page.minutes} min video, now 30 seconds` : "Video"}</span>
              <span className="flex items-center gap-1.5"><Captions className="size-3.5" />{page.source === "transcript" ? "From the transcript" : page.source === "video" ? "AI watched the video" : "From the description (no captions)"}</span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5"><BookOpen className="size-3.5" />{page.words.toLocaleString()} words</span>
              <span className="flex items-center gap-1.5"><Clock className="size-3.5" />{mins} min read, now 30 seconds</span>
            </>
          )}
          <span className="flex items-center gap-1.5"><Sparkles className="size-3.5" />{summary.tone}</span>
          <span className="flex items-center gap-1.5"><Zap className="size-3.5" />{result.cached ? "Saved summary" : `Done in ${(result.tookMs / 1000).toFixed(1)}s`}</span>
        </div>
      </div>

      <Tabs defaultValue="summary" className="gap-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-y bg-muted/30 px-6 py-2.5 md:px-8">
          <TabsList className="h-9 rounded-full p-1">
            <TabsTrigger value="summary" className="rounded-full px-3.5"><Sparkles /> Summary</TabsTrigger>
            <TabsTrigger value="markdown" className="rounded-full px-3.5"><FileText /> Markdown</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={copy}>{copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}</Button>
            <Button variant="ghost" size="sm" onClick={download}><Download /> .md</Button>
            <Button variant="outline" size="sm" nativeButton={false} render={<a href={page.url} target="_blank" rel="noreferrer" />}>
              Original <ArrowUpRight />
            </Button>
          </div>
        </div>

        <TabsContent value="summary">
          <motion.div className="space-y-6 px-6 py-6 md:px-8" initial="hidden" animate="show" transition={{ staggerChildren: 0.06, delayChildren: 0.1 }}>
            <motion.section variants={item} className="rounded-xl border-l-2 border-brand bg-brand-soft/50 px-4 py-3.5">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-brand">TL;DR</p>
              <p className="text-[14.5px] leading-relaxed text-foreground">{summary.tldr}</p>
            </motion.section>

            <motion.section variants={item}>
              <h3 className="mb-2 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Key points <span className="h-px flex-1 bg-border" />
              </h3>
              <ol className="space-y-0.5">
                {summary.keyPoints.map((p, i) => (
                  <motion.li key={i} variants={item} className="flex gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60">
                    <span className="mt-[3px] w-5 shrink-0 font-mono text-[11px] font-medium text-brand tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                    <span className="text-[14px] leading-relaxed">{p}</span>
                  </motion.li>
                ))}
              </ol>
            </motion.section>

            <motion.section variants={item} className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Topics</p>
                <div className="flex flex-wrap gap-1.5">
                  {summary.topics.map((t) => <Badge key={t} variant="secondary" className="h-6 px-2.5 text-xs">{t}</Badge>)}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Best for</p>
                <p className="flex items-start gap-2 text-[13px]"><Users className="mt-0.5 size-4 shrink-0 text-brand" />{summary.audience}</p>
              </div>
            </motion.section>

            {page.truncated && (
              <p className="rounded-xl bg-muted px-4 py-2.5 text-xs text-muted-foreground">{page.kind === "video" ? "This is a long video, so the summary covers its first part (up to about 75 minutes)." : "This is a long page, so the summary covers its first part."}</p>
            )}
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onClick={onReset} className="text-muted-foreground">Summarise another link</Button>
            </div>
          </motion.div>
        </TabsContent>

        <TabsContent value="markdown" className="px-6 py-7 md:px-8">
          <MarkdownView md={md} />
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}
