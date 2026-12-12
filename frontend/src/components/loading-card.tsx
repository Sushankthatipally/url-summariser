"use client";

import { Check, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const STEPS = ["Visiting the page", "Pulling out the main text", "Writing the summary"];

export function LoadingCard({ url }: { url: string }) {
  const [step, setStep] = useState(0);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const a = setTimeout(() => setStep(1), 1400);
    const b = setTimeout(() => setStep(2), 3200);
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => { clearTimeout(a); clearTimeout(b); clearInterval(t); };
  }, []);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
      <Card className="gap-0 overflow-hidden p-0" aria-live="polite" aria-busy="true">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 shrink-0 animate-spin text-brand" />
            <span className="font-medium text-foreground">Loading...</span>
            <span className="truncate">{url}</span>
          </div>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">{secs}s</span>
        </div>
        <div className="grid gap-6 p-6 md:grid-cols-[220px_1fr]">
          <ol className="space-y-3">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-2.5 text-sm">
                <span className={`grid size-5 place-items-center rounded-full border text-[10px] transition-colors ${i < step ? "border-brand bg-brand text-white" : i === step ? "border-brand text-brand" : "text-muted-foreground"}`}>
                  {i < step ? <Check className="size-3" /> : i + 1}
                </span>
                <span className={i <= step ? "text-foreground" : "text-muted-foreground"}>{s}</span>
              </li>
            ))}
          </ol>
          <div className="space-y-3">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-2/3" />
            <div className="flex gap-2 pt-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
