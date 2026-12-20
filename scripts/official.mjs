// Copies the Cayman Islands National Weather Service's sea forecast and any alert in effect into public/official.json,
// because their site does not let another web page read it. Run by .github/workflows/official.yml.
// It fails loudly when the page no longer has the parts it reads, so that a silent stop cannot happen.
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const UA = "CaymanShoreFishing/1.0 (+https://cayman-shore-fishing.onrender.com)";
const OUT = "public/official.json";
const get = async url => { const r = await fetch(url, { headers: { "User-Agent": UA } }); if (!r.ok) throw new Error(url + " HTTP " + r.status); return r.text(); };
const clean = t => t.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "'").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim().slice(0, 160);

const page = await get("https://www.weather.gov.ky/forecast");
const pick = k => { const m = page.match(new RegExp(k + ":\\s*<span[^>]*>([^<]{3,160})<")); return m ? clean(m[1]) : null; };
const waves = pick("Waves"), wind = pick("Wind");
const texts = [...page.matchAll(/alert-item[\s\S]{0,1200}?<h2[^>]*>([^<]{5,160})<\/h2>/g)].map(m => clean(m[1])).filter(a => !/^no\b/i.test(a)).slice(0, 3);
if (!waves && !texts.length) throw new Error("The forecast page has neither a sea forecast nor an alert: its layout may have changed");

// The warnings page says what and where, for the first alert.
let what = null, where = null;
if (texts.length) try { const w = await get("https://www.weather.gov.ky/warnings"), part = k => { const m = w.match(new RegExp("<strong>" + k + ":</strong>(?:\\s*<br\\s*/?>)?\\s*([^<]{2,160})<")); return m ? clean(m[1]) : null; };
  what = part("WHAT"); where = part("WHERE"); } catch (e) { console.log("warnings page: " + e.message); }

const now = new Date(), day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Cayman" }).format(now);
const next = { alerts: texts.map((text, i) => ({ text, what: i ? null : what, where: i ? null : where })), waves, wind, day };
const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
const same = JSON.stringify({ ...prev, checked: undefined }) === JSON.stringify({ ...next, checked: undefined });
// Written when something changed, and once a day in any case, so that the page can tell a fresh copy from a stopped job.
if (same) console.log("unchanged");
else { writeFileSync(OUT, JSON.stringify({ ...next, checked: now.toISOString() }, null, 1) + "\n"); console.log("written", JSON.stringify(next)); }
