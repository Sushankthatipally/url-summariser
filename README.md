<p align="center">
  <img src="frontend/src/app/icon.svg" width="72" alt="skim. logo" />
</p>

<h1 align="center">skim.</h1>

<p align="center">
  Paste a link to any article, web page or YouTube video and get a short summary, the key points and the main topics in a few seconds.
</p>

<p align="center">
  <a href="https://skim.sushank.dev"><b>Live app</b></a> ·
  <a href="#run-it-locally"><b>Run it locally</b></a> ·
  <a href="#how-it-works"><b>How it works</b></a>
</p>

---

## What it does

1. You paste a URL and press **Summarize**.
2. The backend visits the page and pulls out the main text. Menus, footers, ads and scripts are dropped using Mozilla Readability, the same engine behind Firefox Reader View.
3. For YouTube links it reads the video's transcript instead of the page, so the summary covers what is actually said in the video.
4. The text goes to the **Google Gemini API (free tier)**, which returns a structured summary: a TL;DR, 3 to 6 key points, topic tags, who the page is for and its tone.
5. The frontend shows it with a loading state while it works, and keeps your recent summaries in the browser.

Extras: a Markdown view of every summary with copy and download as `.md`, dark mode, a recent history, a 24 hour cache so the same link is never summarised twice, and clear error messages (bad link, site down, not a web page, page needs JavaScript or a login, private address, AI busy).

## Tech stack

| Part | Tech |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Motion, lucide icons |
| Backend | Node.js 22, Express 5, TypeScript |
| Scraping | native `fetch`, `linkedom` + `@mozilla/readability`, YouTube transcripts |
| AI | Google Gemini API, free tier (`gemini-3.5-flash-lite`, falls back to `gemini-3.5-flash`) with JSON schema output, validated with `zod` |
| Deploy | Frontend on Vercel, backend in Docker on a small AWS EC2 instance behind Caddy (HTTPS) |

## Run it locally

You need **Node.js 22+** and **pnpm** (`npm i -g pnpm`). Get a free Gemini API key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).

```
url-summariser/
├── backend/    Express API  (http://localhost:4000)
│   └── .env    <- put your GEMINI_API_KEY here
└── frontend/   Next.js app (http://localhost:3000)
    └── .env.local   <- optional, points the app at the API
```

### 1. Backend

```bash
cd backend
cp .env.example .env        # then open .env and set GEMINI_API_KEY=your-key
pnpm install
pnpm dev                    # http://localhost:4000
```

The `.env` file goes in the **`backend/`** folder, next to `package.json`. Only `GEMINI_API_KEY` is required:

| Variable | Default | What it does |
|---|---|---|
| `GEMINI_API_KEY` | (required) | Your free Gemini API key |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Main model (free tier allows about 500 requests a day) |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash` | Used if the main model fails or is busy |
| `PORT` | `4000` | API port |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Frontend origins allowed by CORS, comma separated |
| `RATE_LIMIT_PER_10_MIN` | `8` | Summaries per visitor in any 10 minutes |
| `RATE_LIMIT_PER_DAY` | `30` | Summaries per visitor per day |
| `GLOBAL_DAILY_LIMIT` | `300` | Summaries per day for everyone together, keeps the free AI quota safe |
| `NOTIFY_EMAIL_TO`, `SMTP_USER`, `SMTP_PASSWORD` | (off) | Optional email alerts for new visitors and summaries over SMTP (Gmail app password) |

Check it works: `curl -X POST localhost:4000/api/summarize -H "Content-Type: application/json" -d '{"url":"https://www.paulgraham.com/greatwork.html"}'`

### 2. Frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env.local  # optional, default already points to http://localhost:4000
pnpm install
pnpm dev                    # http://localhost:3000
```

`frontend/.env.local` has a single setting, `NEXT_PUBLIC_API_URL`, the address of the backend.

### Tests

```bash
cd backend && pnpm test     # URL safety checks, YouTube link parsing, text clean up
cd frontend && pnpm lint && pnpm build
```

## API

`POST /api/summarize` with `{ "url": "https://..." }` returns:

```json
{
  "page": { "url": "...", "title": "...", "site": "...", "words": 11619, "kind": "article", "source": "page" },
  "summary": {
    "tldr": "Two or three plain sentences.",
    "keyPoints": ["...", "..."],
    "topics": ["...", "..."],
    "audience": "Who it is useful for",
    "tone": "Informative"
  },
  "cached": false,
  "tookMs": 2400
}
```

Errors come back as `{ "error": "A message you can show to the user" }` with a fitting status code. `GET /api/health` is a health check.

## How it works

- **Scraping.** The page is fetched with a 12 second timeout and a 3 MB cap. Readability finds the article; if it can't, the visible body text is used. Pages with almost no text get a clear message instead of a made up summary.
- **YouTube.** Video links (`watch`, `youtu.be`, `shorts`, `live`, `embed`) are read through the video's captions. If a video has no captions, its description is used and the app says so.
- **Safety.** The backend only fetches public `http(s)` addresses. Localhost, private networks and cloud metadata addresses are blocked, and every redirect is checked again, so the server can't be used to reach its own network.
- **Rate limits.** Each visitor can run 8 summaries in 10 minutes and 30 a day, and the whole app stops at 300 a day so the free AI quota is never used up. Links already summarised in the last 24 hours come from the cache and don't count.
- **AI.** Gemini is asked for JSON that matches a schema, and the result is validated with zod. If the main model fails, a second model is tried. The prompt tells it to use only facts from the page.
- **Free tier friendly.** Flash-Lite is used first because its free daily limit is much higher, and identical links are cached for 24 hours.

## Project structure

```
backend/src/
  index.ts        Express app, routes, rate limit, cache
  scrape.ts       fetch + Readability text extraction
  youtube.ts      YouTube video details and transcript
  summarise.ts    Gemini call, schema, fallback model
  safe-url.ts     blocks private and local addresses
frontend/src/
  app/            layout, page, icon
  components/     navbar, summariser, summary card, loading and empty states
  lib/            API client, recent history
```
