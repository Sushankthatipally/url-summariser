import { GoogleGenAI, MediaResolution, Type } from "@google/genai";
import { z } from "zod";
import { VIDEO_SECONDS_LIMIT, type Page } from "./scrape.js";
import { UserError } from "./safe-url.js";

// Free tier: Flash-Lite allows about 500 requests a day, Flash about 20, so Lite goes first.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const FALLBACK = process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash";
let client: GoogleGenAI | null = null;
const ai = () => {
  if (!process.env.GEMINI_API_KEY) throw new UserError("The server has no GEMINI_API_KEY set.", 500);
  return (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));
};

export const Summary = z.object({
  tldr: z.string(),
  keyPoints: z.array(z.string()).min(2).max(7),
  topics: z.array(z.string()).max(6),
  audience: z.string(),
  tone: z.string(),
});
export type Summary = z.infer<typeof Summary>;

const schema = {
  type: Type.OBJECT,
  properties: {
    tldr: { type: Type.STRING, description: "2 or 3 plain sentences on what the page says and why it matters." },
    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING }, description: "3 to 6 short, specific takeaways. Keep facts and numbers from the page." },
    topics: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Up to 5 short topic tags, 1 to 3 words each." },
    audience: { type: Type.STRING, description: "Who would find this page useful, in under 12 words." },
    tone: { type: Type.STRING, description: "One or two words, e.g. Informative, Opinion, Tutorial, News, Marketing." },
  },
  required: ["tldr", "keyPoints", "topics", "audience", "tone"],
  propertyOrdering: ["tldr", "keyPoints", "topics", "audience", "tone"],
};

const SYSTEM = `You summarise web pages for a busy reader.
Rules:
- Use only what the page says. Never add facts, numbers or opinions that are not in the text.
- Write plain, simple English. Short sentences. No hype words.
- Never use em dashes or en dashes. Use commas, full stops or the word "to".
- If the text is mostly navigation, cookie notices or errors, say so honestly in the TL;DR.
- For a video, describe what the video covers ("The video explains..."), not the page around it.`;

/** Last line of defence for the "no em dashes" rule, whatever the model returns. */
export const noDashes = (s: string) =>
  s.replace(/\s*\u2014\s*/g, ", ").replace(/(\d)\s*\u2013\s*(\d)/g, "$1 to $2").replace(/\s*\u2013\s*/g, ", ").replace(/,\s*,/g, ",").trim();

export async function summarise(page: Page): Promise<Summary> {
  const watching = page.source === "video";
  const what = page.kind === "video" ? (page.source === "transcript" ? "a YouTube video (from its transcript)" : "a YouTube video (watch it, sound included)") : "a web page";
  const prompt = `You are summarising ${what}.\nTitle: ${page.title}\nSite: ${page.site}\nURL: ${page.url}${page.truncated ? "\n(Only the first part of a long page is included.)" : ""}\n\nPage text:\n${page.text}`;
  const contents = watching
    ? [{ role: "user", parts: [
        { fileData: { fileUri: page.url }, videoMetadata: { fps: 0.2, endOffset: `${VIDEO_SECONDS_LIMIT}s` } },
        { text: `You are summarising ${what}.\nTitle: ${page.title}\nChannel: ${page.byline ?? "unknown"}${page.truncated ? "\n(Only the first 75 minutes are included.)" : ""}` },
      ] }]
    : prompt;
  let lastError: unknown;
  let rateLimited = false;
  // Try the main model, then a lighter fallback (separate free quota) if it errors or returns bad JSON.
  for (const model of [MODEL, FALLBACK]) {
    try {
      const res = await ai().models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: SYSTEM, responseMimeType: "application/json", responseSchema: schema, temperature: 0.3,
          ...(watching ? { mediaResolution: MediaResolution.MEDIA_RESOLUTION_LOW } : {}),
        },
      });
      const parsed = Summary.parse(JSON.parse(res.text ?? ""));
      return {
        tldr: noDashes(parsed.tldr),
        keyPoints: parsed.keyPoints.map(noDashes),
        topics: parsed.topics.map(noDashes),
        audience: noDashes(parsed.audience),
        tone: noDashes(parsed.tone),
      };
    } catch (e) {
      lastError = e;
      if (/429|RESOURCE_EXHAUSTED|quota/i.test(String((e as Error)?.message ?? e))) rateLimited = true;
      console.warn(`summarise: ${model} failed, ${String((e as Error)?.message ?? e).slice(0, 160)}`);
    }
  }
  if (rateLimited) throw new UserError("The free AI quota is busy right now. Please try again in a minute.", 429);
  console.error("summarise failed:", lastError);
  throw new UserError("The AI couldn't summarise this page. Please try again.", 502);
}
