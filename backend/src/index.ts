import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { TtlCache } from "./cache.js";
import * as notify from "./notify.js";
import { scrape } from "./scrape.js";
import { UserError } from "./safe-url.js";
import { summarise } from "./summarise.js";

const app = express();
app.set("trust proxy", 1); // behind one reverse proxy (Caddy) in production
app.use(express.json({ limit: "10kb" }));

const origins = (process.env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origins.length ? origins : true }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, ai: Boolean(process.env.GEMINI_API_KEY) });
});

const limit = (windowMs: number, max: number, message: string, global = false) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: message },
    ...(global ? { keyGenerator: () => "everyone" } : {}),
  });

// Layered limits so a public demo can't burn the free AI quota. Cached links never reach these.
const limiters = [
  limit(10 * 60 * 1000, Number(process.env.RATE_LIMIT_PER_10_MIN ?? 8), "Slow down a little. You can summarise more links in a few minutes."),
  limit(24 * 60 * 60 * 1000, Number(process.env.RATE_LIMIT_PER_DAY ?? 30), "You've reached today's limit for this demo. Please come back tomorrow."),
  limit(24 * 60 * 60 * 1000, Number(process.env.GLOBAL_DAILY_LIMIT ?? 300), "The demo has used up today's free AI quota. Please try again tomorrow.", true),
];

const Visit = z.object({ path: z.string().max(300).default("/"), referrer: z.string().max(300).default(""), owner: z.boolean().default(false) });

/** The page calls this once per browser session. Bots that don't run JavaScript never reach it. */
app.post("/api/visit", (req: Request, res: Response) => {
  const v = Visit.safeParse(req.body ?? {});
  if (v.success && !v.data.owner) notify.visit(req.ip ?? "", req.get("user-agent") ?? "", v.data.referrer, v.data.path);
  res.json({ ok: true });
});

const Body = z.object({ url: z.string().min(4).max(2048), owner: z.boolean().optional() });
const cache = new TtlCache<object>(24 * 60 * 60 * 1000);
const cacheKey = (u: string) => u.trim().replace(/#.*$/, "").replace(/\/$/, "").toLowerCase();
const withScheme = (u: string) => (/^[a-z]+:\/\//i.test(u.trim()) ? u.trim() : `https://${u.trim()}`);

/** Serve links summarised in the last 24 hours straight from memory, before any rate limit. */
function fromCache(req: Request, res: Response, next: NextFunction) {
  const url = typeof req.body?.url === "string" ? req.body.url : "";
  const hit = url && cache.get(cacheKey(withScheme(url)));
  if (hit) return res.json({ ...hit, cached: true, tookMs: 0 });
  next();
}

app.post("/api/summarize", fromCache, ...limiters, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { url, owner } = Body.parse(req.body);
    const started = Date.now();
    const target = withScheme(url);
    const page = await scrape(target);
    const summary = await summarise(page);
    const body = {
      page: { url: page.url, title: page.title, site: page.site, byline: page.byline, favicon: page.favicon, words: page.words, truncated: page.truncated, kind: page.kind, source: page.source, minutes: page.minutes },
      summary,
    };
    cache.set(cacheKey(target), body);
    if (!owner) notify.summarised(req.ip ?? "", page.url, page.title);
    res.json({ ...body, cached: false, tookMs: Date.now() - started });
  } catch (e) {
    next(e);
  }
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) return res.status(400).json({ error: "Please send a URL to summarise." });
  if (err instanceof UserError) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our side. Please try again." });
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`url-summariser backend on http://localhost:${port}`));
