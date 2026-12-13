export interface Summary {
  tldr: string;
  keyPoints: string[];
  topics: string[];
  audience: string;
  tone: string;
}

export interface PageInfo {
  url: string;
  title: string;
  site: string;
  byline: string | null;
  favicon: string;
  words: number;
  truncated: boolean;
  kind?: "article" | "video";
  source?: "page" | "transcript" | "description" | "video";
  minutes?: number;
}

export interface SummaryResult {
  page: PageInfo;
  summary: Summary;
  cached: boolean;
  tookMs: number;
  savedAt?: number;
}

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

/** ?me=1 marks the owner's browser so their own use never sends alert emails. */
export function isOwner(): boolean {
  if (typeof window === "undefined") return false;
  const url = new URL(location.href);
  if (url.searchParams.get("me") === "1") {
    localStorage.setItem("skim:me", "1");
    url.searchParams.delete("me");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }
  return localStorage.getItem("skim:me") === "1";
}

export function sendVisit() {
  if (sessionStorage.getItem("skim:visit")) return;
  sessionStorage.setItem("skim:visit", "1");
  fetch(`${API_URL}/api/visit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: location.pathname, referrer: document.referrer, owner: isOwner() }),
    keepalive: true,
  }).catch(() => {});
}

export async function summarize(url: string, signal?: AbortSignal): Promise<SummaryResult> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/summarize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, owner: isOwner() }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new Error("Couldn't reach the summariser server. Check that the backend is running.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
  return data as SummaryResult;
}

export function toMarkdown(r: SummaryResult): string {
  return [
    `# ${r.page.title}`,
    `${r.page.url}`,
    "",
    "## TL;DR",
    r.summary.tldr,
    "",
    "## Key points",
    ...r.summary.keyPoints.map((p) => `- ${p}`),
    "",
    `Topics: ${r.summary.topics.join(", ")}`,
  ].join("\n");
}

export const readMinutes = (words: number) => Math.max(1, Math.round(words / 230));
