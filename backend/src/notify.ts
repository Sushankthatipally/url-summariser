import nodemailer from "nodemailer";

/** Optional email alerts for visits and summaries. Off unless NOTIFY_EMAIL_TO, SMTP_USER and SMTP_PASSWORD are set. */
const TO = process.env.NOTIFY_EMAIL_TO ?? "";
const USER = process.env.SMTP_USER ?? "";
const PASS = process.env.SMTP_PASSWORD ?? "";
const SITE = process.env.SITE_NAME ?? "skim.";
const VISIT_COOLDOWN_MS = Number(process.env.NOTIFY_COOLDOWN_MIN ?? 30) * 60_000;
const SUMMARY_COOLDOWN_MS = 10 * 60_000;
const BOT = /bot|crawler|spider|preview|curl|wget|python-requests|headless|monitor|uptime|facebookexternalhit|slurp/i;

const enabled = () => Boolean(TO && USER && PASS);
const transport = () =>
  nodemailer.createTransport({ host: process.env.SMTP_HOST ?? "smtp.gmail.com", port: Number(process.env.SMTP_PORT ?? 465), secure: true, auth: { user: USER, pass: PASS } });

const lastVisit = new Map<string, number>();
const lastSummary = new Map<string, number>();
let day = "";
let visitsToday = 0;

const ist = () => new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " IST";

async function geo(ip: string): Promise<{ city?: string; regionName?: string; country?: string; isp?: string }> {
  try {
    const r = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,regionName,city,isp`, { signal: AbortSignal.timeout(4000) });
    const d = (await r.json()) as { status?: string };
    return d.status === "success" ? (d as never) : {};
  } catch {
    return {};
  }
}

function device(ua: string): string {
  const u = ua.toLowerCase();
  const os = [["iphone", "iPhone"], ["ipad", "iPad"], ["android", "Android"], ["mac os", "macOS"], ["windows", "Windows"], ["linux", "Linux"]].find(([k]) => u.includes(k))?.[1] ?? "Unknown OS";
  const br = [["edg/", "Edge"], ["chrome/", "Chrome"], ["firefox/", "Firefox"], ["safari/", "Safari"]].find(([k]) => u.includes(k))?.[1] ?? "Unknown browser";
  return `${br} on ${os}`;
}

function send(subject: string, text: string) {
  transport().sendMail({ from: `${SITE} <${USER}>`, to: TO, subject, text }).catch((e: Error) => console.error("[notify] send failed:", e.message));
}

const coolingDown = (map: Map<string, number>, ip: string, ms: number) => {
  const now = Date.now();
  if (now - (map.get(ip) ?? 0) < ms) return true;
  map.set(ip, now);
  if (map.size > 5000) map.clear();
  return false;
};

export function visit(ip: string, ua: string, referrer: string, path: string) {
  if (!enabled() || BOT.test(ua)) return;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  if (today !== day) { day = today; visitsToday = 0; }
  visitsToday++;
  if (coolingDown(lastVisit, ip, VISIT_COOLDOWN_MS)) return;
  const count = visitsToday;
  void geo(ip).then((g) => {
    const place = [g.city, g.regionName, g.country].filter(Boolean).join(", ") || "Unknown location";
    send(`${SITE}: new visitor from ${g.city || g.country || "somewhere"}`, [
      `Someone opened ${SITE}.`, "",
      `When:      ${ist()}`,
      `Where:     ${place}`,
      `Network:   ${g.isp || "unknown"}`,
      `Device:    ${device(ua)}`,
      `Came from: ${referrer || "direct link / typed URL"}`,
      `Page:      ${path}`,
      `IP:        ${ip}`, "",
      `Visits today so far: ${count}. You get at most one email per visitor every ${VISIT_COOLDOWN_MS / 60000} minutes.`,
    ].join("\n"));
  });
}

export function summarised(ip: string, url: string, title: string) {
  if (!enabled() || coolingDown(lastSummary, ip, SUMMARY_COOLDOWN_MS)) return;
  void geo(ip).then((g) => {
    const place = [g.city, g.country].filter(Boolean).join(", ") || "unknown location";
    send(`${SITE}: someone summarised "${title.slice(0, 60)}"`, `A visitor from ${place} summarised a link at ${ist()}.\n\nTitle: ${title}\nLink:  ${url}\nIP:    ${ip}`);
  });
}
