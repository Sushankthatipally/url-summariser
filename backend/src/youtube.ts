import { UserError } from "./safe-url.js";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
// Skip YouTube's cookie consent page, which otherwise replaces the video page in some regions.
const COOKIE = "CONSENT=YES+cb; SOCS=CAI";

export interface Video {
  id: string;
  url: string;
  title: string;
  channel: string;
  description: string;
  transcript: string | null;
  lengthSeconds: number;
}

/** Returns the video id for YouTube video links, null for anything else. */
export function youtubeId(u: URL): string | null {
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  if (host === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
  if (host !== "youtube.com" && host !== "youtube-nocookie.com") return null;
  if (u.pathname === "/watch") return u.searchParams.get("v");
  const m = u.pathname.match(/^\/(shorts|embed|live|v)\/([\w-]{6,})/);
  return m ? m[2] : null;
}

export const isYoutubeHome = (u: URL) => /(^|\.)youtube\.com$/.test(u.hostname) && !youtubeId(u);

function extractJson(html: string, marker: string): unknown {
  const i = html.indexOf(marker);
  if (i < 0) return null;
  const start = html.indexOf("{", i);
  let depth = 0, inStr = false, esc = false;
  for (let j = start; j < html.length; j++) {
    const c = html[j];
    if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) {
      try { return JSON.parse(html.slice(start, j + 1)); } catch { return null; }
    }
  }
  return null;
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

const ANDROID_UA = "com.google.android.youtube/20.10.38 (Linux; U; Android 14)";

type Track = { baseUrl: string; languageCode: string; kind?: string };
type Player = {
  playabilityStatus?: { status?: string; reason?: string };
  videoDetails?: { title?: string; author?: string; shortDescription?: string; lengthSeconds?: string };
  captions?: { playerCaptionsTracklistRenderer?: { captionTracks?: Track[] } };
};

/** YouTube's app API still hands out caption links that work without a browser token. */
async function androidPlayer(id: string): Promise<Player | null> {
  try {
    const res = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": ANDROID_UA },
      body: JSON.stringify({ context: { client: { clientName: "ANDROID", clientVersion: "20.10.38", androidSdkVersion: 34, hl: "en" } }, videoId: id }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? ((await res.json()) as Player) : null;
  } catch {
    return null;
  }
}

async function transcript(tracks: Track[]): Promise<string | null> {
  if (!tracks?.length) return null;
  const pick =
    tracks.find((t) => t.languageCode.startsWith("en") && t.kind !== "asr") ??
    tracks.find((t) => t.languageCode.startsWith("en")) ??
    tracks[0];
  try {
    const res = await fetch(pick.baseUrl, { headers: { "user-agent": ANDROID_UA }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    const xml = await res.text();
    const parts = [...xml.matchAll(/<(?:text|p)\b[^>]*>([\s\S]*?)<\/(?:text|p)>/g)].map((m) => decode(m[1].replace(/<[^>]+>/g, "")).trim());
    const text = parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    return text.length > 200 ? text : null;
  } catch {
    return null;
  }
}

/** Title and channel from YouTube's public oEmbed endpoint, which works even where the player API is blocked. */
async function oembed(id: string, url: string): Promise<Video | null> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const d = (await r.json()) as { title?: string; author_name?: string };
    return d.title ? { id, url, title: d.title, channel: d.author_name ?? "YouTube", description: "", transcript: null, lengthSeconds: 0 } : null;
  } catch {
    return null;
  }
}

export async function fetchVideo(id: string): Promise<Video> {
  const url = `https://www.youtube.com/watch?v=${id}`;
  const app = await androidPlayer(id);
  const ad = app?.videoDetails;
  if (ad?.title && app?.playabilityStatus?.status === "OK") {
    return {
      id,
      url,
      title: ad.title,
      channel: ad.author ?? "YouTube",
      description: (ad.shortDescription ?? "").trim(),
      transcript: await transcript(app.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? []),
      lengthSeconds: Number(ad.lengthSeconds ?? 0),
    };
  }

  // YouTube often blocks cloud servers ("confirm you're not a bot"). oEmbed still gives the title and channel,
  // and the summariser then lets the model watch the video itself.
  const basic = await oembed(id, url);
  if (basic) return basic;

  // Last resort: read the public watch page.
  const res = await fetch(`${url}&hl=en`, {
    headers: { "user-agent": UA, cookie: COOKIE, "accept-language": "en" },
    signal: AbortSignal.timeout(12_000),
  }).catch(() => { throw new UserError("Couldn't reach YouTube.", 502); });
  if (!res.ok) throw new UserError(`YouTube answered with an error (${res.status}).`, 502);
  const html = await res.text();
  const player = extractJson(html, "ytInitialPlayerResponse") as Player | null;
  const d = player?.videoDetails;
  if (!d?.title) {
    const reason = player?.playabilityStatus?.reason ?? app?.playabilityStatus?.reason;
    throw new UserError(reason ? `YouTube says: ${reason}` : "Couldn't read that YouTube video. It may be private, age restricted or removed.", 422);
  }
  return {
    id,
    url,
    title: d.title,
    channel: d.author ?? "YouTube",
    description: (d.shortDescription ?? "").trim(),
    transcript: await transcript(player?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? []),
    lengthSeconds: Number(d.lengthSeconds ?? 0),
  };
}
