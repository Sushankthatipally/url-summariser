import { FileText, Globe, Sparkles } from "lucide-react";

const STEPS = [
  { icon: Globe, title: "Visit", text: "The backend fetches the page you paste." },
  { icon: FileText, title: "Extract", text: "It pulls out the main article text and drops menus and ads." },
  { icon: Sparkles, title: "Summarise", text: "AI writes a TL;DR, the key points and topics." },
];

export function EmptyState() {
  return (
    <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/50 px-8 py-12 text-center">
      <div className="relative mb-6">
        <div className="grid size-16 place-items-center rounded-2xl bg-brand-soft text-brand">
          <Sparkles className="size-7" />
        </div>
        <div className="absolute -right-2 -top-2 size-4 rounded-full bg-highlight" />
      </div>
      <h2 className="font-heading text-3xl tracking-tight">Your summary shows up here</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">Paste a link on the left, or pick one of the examples to see how it works.</p>
      <ol className="mt-10 grid w-full max-w-xl gap-3 text-left sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="rounded-2xl border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <s.icon className="size-4 text-brand" />
              <span className="font-mono text-[11px] text-muted-foreground">0{i + 1}</span>
            </div>
            <p className="text-sm font-medium">{s.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
