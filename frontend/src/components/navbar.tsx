"use client";

import { History, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LogoMark, Wordmark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { SummaryResult } from "@/lib/api";
import { saveRecent, useRecent } from "@/lib/recent";

function GithubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
      <path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.6-1.4-1.4-1.8-1.4-1.8-1.1-.8.1-.7.1-.7 1.2.1 1.9 1.2 1.9 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.7.3 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z" />
    </svg>
  );
}

const ago = (r: SummaryResult & { savedAt?: number }) => {
  if (!r.savedAt) return "";
  const m = Math.round((Date.now() - r.savedAt) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

export function Navbar({ onNew, onOpen, activeUrl }: { onNew: () => void; onOpen: (r: SummaryResult) => void; activeUrl?: string }) {
  const recent = useRecent();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-3 z-40 px-3 md:top-4 md:px-5">
      <nav className="relative mx-auto flex h-16 w-full max-w-6xl items-center gap-2 rounded-full border bg-card/80 px-2.5 shadow-[0_10px_30px_-18px_rgba(0,0,0,0.35)] backdrop-blur-xl supports-[backdrop-filter]:bg-card/70">
        <Link href="/" className="flex items-center gap-2.5 rounded-full py-1 pl-0.5 pr-3" aria-label="skim. home">
          <LogoMark className="size-10" />
          <Wordmark />
        </Link>

        <div className="flex items-center gap-1 rounded-full bg-muted p-1 md:absolute md:left-1/2 md:-translate-x-1/2">
          <button type="button" onClick={onNew}
            className="flex h-9 items-center gap-1.5 rounded-full bg-background px-4 text-sm font-medium text-foreground shadow-sm ring-1 ring-foreground/5 transition-colors hover:text-brand">
            <Plus className="size-4" /> <span className="hidden sm:inline">New summary</span><span className="sm:hidden">New</span>
          </button>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger className="flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[popup-open]:bg-background data-[popup-open]:text-foreground data-[popup-open]:shadow-sm">
              <History className="size-4" /> <span className="hidden sm:inline">Recent</span>
              {recent.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 font-mono text-[10px] font-semibold text-white">{recent.length}</span>}
            </PopoverTrigger>
            <PopoverContent align="center" sideOffset={14} className="w-[380px] gap-0 rounded-2xl p-0">
              <div className="flex items-center justify-between border-b px-4 py-3">
                <div>
                  <p className="text-sm font-semibold">Recent summaries</p>
                  <p className="text-xs text-muted-foreground">Saved in this browser only</p>
                </div>
                {recent.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => saveRecent([])} className="text-muted-foreground"><Trash2 /> Clear</Button>
                )}
              </div>
              {recent.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nothing yet. Your summaries will show up here.</p>
              ) : (
                <ul className="max-h-[360px] overflow-y-auto p-1.5">
                  {recent.map((r) => (
                    <li key={r.page.url}>
                      <button type="button" onClick={() => { onOpen(r); setOpen(false); }}
                        className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-muted ${activeUrl === r.page.url ? "bg-brand-soft" : ""}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={r.page.favicon} alt="" className="size-5 shrink-0 rounded" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{r.page.title}</span>
                          <span className="block truncate text-[11px] text-muted-foreground">{r.page.site}{ago(r) && ` · ${ago(r)}`}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </PopoverContent>
          </Popover>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <Button variant="ghost" size="icon" aria-label="GitHub repository" nativeButton={false}
            render={<a href="https://github.com/Sushankthatipally/url-summariser" target="_blank" rel="noreferrer" />}>
            <GithubIcon />
          </Button>
        </div>
      </nav>
    </header>
  );
}
