import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { assertPublicUrl, UserError } from "./safe-url.js";
import { fetchVideo, isYoutubeHome, youtubeId } from "./youtube.js";

const MAX_BYTES = 3_000_000;
const MAX_REDIRECTS = 4;
const TIMEOUT_MS = 12_000;
// Long enough for most articles and a 1 to 2 hour talk, still well inside the free tier's tokens per minute.
export const MAX_CHARS = 60_000;
const MAX_VIDEO_CHARS = 120_000;
export const VIDEO_SECONDS_LIMIT = 75 * 60; // the AI watches at most the first 75 minutes (free tier token budget)

export interface Page {
  url: string;
  title: string;
  site: string;
  byline: string | null;
  excerpt: string | null;
  text: string;
  words: number;
  truncated: boolean;
  favicon: string;
  kind: "article" | "video";
  source: "page" | "transcript" | "description" | "video";
  minutes?: number;
}

async function fetchHtml(start: URL): Promise<{ html: string; finalUrl: URL }> {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(url.href); // re-check every hop so a redirect can't reach a private address
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; url-summariser/1.0)",
        accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
        "accept-language": "en",
      },
    }).catch((e: Error) => {
      throw new UserError(e.name === "TimeoutError" ? "The page took too long to respond." : "Couldn't reach that page.", 502);
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    if (!res.ok) throw new UserError(`The site answered with an error (${res.status}).`, 502);
    const type = res.headers.get("content-type") ?? "";
    if (!/text\/html|application\/xhtml|text\/plain/i.test(type)) {
      throw new UserError("That link isn't a web page (it looks like a file or an image).", 415);
    }
    const reader = res.body!.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) { await reader.cancel(); break; }
      chunks.push(value);
    }
    return { html: new TextDecoder().decode(Buffer.concat(chunks)), finalUrl: url };
  }
  throw new UserError("Too many redirects.", 502);
}

const clean = (s: string) => s.replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*/g, "\n\n").trim();

const MIN_WORDS = 60;

async function scrapeVideo(id: string): Promise<Page> {
  const v = await fetchVideo(id);
  // Drop caption tags like [music] / [applause]; a transcript with little real speech is worse than the description.
  const spoken = v.transcript?.replace(/\[[^\]]{1,30}\]/g, " ").replace(/\s+/g, " ").trim() ?? "";
  if (spoken.split(/\s+/).filter(Boolean).length < 80) v.transcript = null;
  else v.transcript = spoken;
  const minutes = v.lengthSeconds ? Math.max(1, Math.round(v.lengthSeconds / 60)) : undefined;
  if (!v.transcript) {
    // No transcript we can read: the AI watches the video directly (see summarise.ts).
    return {
      url: v.url, title: v.title, site: "YouTube", byline: v.channel, excerpt: null, text: "", words: 0,
      truncated: v.lengthSeconds > VIDEO_SECONDS_LIMIT,
      favicon: "https://www.youtube.com/favicon.ico", kind: "video", source: "video", minutes,
    };
  }
  const body = v.transcript;
  const words = body.split(/\s+/).filter(Boolean).length;
  const header = `Video by ${v.channel}${v.lengthSeconds ? `, ${Math.round(v.lengthSeconds / 60)} minutes long` : ""}.`;
  const text = clean(`${header}\n\nTranscript:\n${v.transcript}`);
  const truncated = text.length > MAX_VIDEO_CHARS;
  return {
    url: v.url,
    title: v.title,
    site: "YouTube",
    byline: v.channel,
    excerpt: null,
    text: truncated ? text.slice(0, MAX_VIDEO_CHARS) : text,
    words,
    truncated,
    favicon: "https://www.youtube.com/favicon.ico",
    kind: "video",
    source: "transcript",
    minutes,
  };
}

export async function scrape(raw: string): Promise<Page> {
  const start = await assertPublicUrl(raw);
  const vid = youtubeId(start);
  if (vid) return scrapeVideo(vid);
  if (isYoutubeHome(start)) throw new UserError("That's the YouTube home page. Paste a link to a specific video instead.", 422);

  const { html, finalUrl } = await fetchHtml(start);
  const redirectedVid = youtubeId(finalUrl);
  if (redirectedVid) return scrapeVideo(redirectedVid);
  const { document } = parseHTML(html);
  const metaTitle = document.querySelector("meta[property='og:title']")?.getAttribute("content");
  const siteName = document.querySelector("meta[property='og:site_name']")?.getAttribute("content");

  const article = new Readability(document as unknown as Document, { charThreshold: 200 }).parse();
  let text = clean(article?.textContent ?? "");
  if (text.length < 200) {
    // Readability found no article: fall back to the visible body text.
    const { document: d2 } = parseHTML(html);
    d2.querySelectorAll("script,style,noscript,svg,nav,footer,header,form,iframe").forEach((n) => n.remove());
    text = clean(d2.body?.textContent ?? "");
  }
  if (text.split(/\s+/).filter(Boolean).length < MIN_WORDS) {
    throw new UserError("This page has very little readable text (it's mostly menus, or it needs JavaScript or a login). Paste a link to a specific article or video.", 422);
  }
  const truncated = text.length > MAX_CHARS;
  return {
    url: finalUrl.href,
    title: clean(article?.title || metaTitle || document.title || finalUrl.hostname),
    site: siteName || article?.siteName || finalUrl.hostname.replace(/^www\./, ""),
    byline: article?.byline ? clean(article.byline) : null,
    excerpt: article?.excerpt ? clean(article.excerpt) : null,
    text: truncated ? text.slice(0, MAX_CHARS) : text,
    words: text.split(/\s+/).filter(Boolean).length,
    truncated,
    favicon: `https://www.google.com/s2/favicons?domain=${finalUrl.hostname}&sz=64`,
    kind: "article",
    source: "page",
  };
}
