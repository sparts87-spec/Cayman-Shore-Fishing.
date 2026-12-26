// Saves one copy of the open-sea, tide and wind forecast for every spot into out/weather.json.
// Run by .github/workflows/weather.yml, which puts that file on the branch "weather-data" (not on main, so the site is not rebuilt each time).
// It asks for the same three things, in the same form, as public/index.html does, so the copy can stand in for them.
// It fails loudly when a reply is missing or has the wrong shape, and then the last good copy stays.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const UA = "CaymanShoreFishing/1.0 (+https://cayman-shore-fishing.onrender.com)";
const page = readFileSync("public/index.html", "utf8");
// The spots and the tide point are read from the page itself, so that there is one list to keep.
const spots = [...page.matchAll(/\{ id: "([a-z]+)", name: "([^"]+)"[^\n]*?lat: (-?[\d.]+), lon: (-?[\d.]+)/g)].map(m => ({ id: m[1], name: m[2], lat: +m[3], lon: +m[4] }));
const tide = page.match(/const TIDE = \{ lat: (-?[\d.]+), lon: (-?[\d.]+) \}/);
if (spots.length < 10 || !tide) throw new Error("Could not read the spots or the tide point from public/index.html (" + spots.length + " spots)");

const q = "latitude=" + spots.map(p => p.lat).join(",") + "&longitude=" + spots.map(p => p.lon).join(",") + "&timeformat=unixtime&timezone=GMT";
const get = async (what, url) => { const r = await fetch(url, { headers: { "User-Agent": UA } }); if (!r.ok) throw new Error(what + ": HTTP " + r.status + " " + (await r.text()).slice(0, 200)); return r.json(); };
const marine = await get("waves", "https://marine-api.open-meteo.com/v1/marine?" + q + "&hourly=wave_height,wave_direction,wave_period&forecast_hours=24");
const level = await get("tide", "https://marine-api.open-meteo.com/v1/marine?latitude=" + tide[1] + "&longitude=" + tide[2] + "&timeformat=unixtime&timezone=GMT&hourly=sea_level_height_msl&past_hours=24&forecast_hours=48");
const wind = await get("wind", "https://api.open-meteo.com/v1/forecast?" + q + "&hourly=wind_speed_10m,wind_direction_10m,precipitation_probability&wind_speed_unit=kn&forecast_hours=24");
for (const [what, v] of [["waves", marine], ["wind", wind]]) if (!Array.isArray(v) || v.length !== spots.length || !v[0].hourly) throw new Error(what + ": the reply does not have one entry for each spot");
if (!level.hourly || !level.hourly.sea_level_height_msl) throw new Error("tide: the reply has no sea level");

mkdirSync("out", { recursive: true });
writeFileSync("out/weather.json", JSON.stringify({ checked: new Date().toISOString(), source: "Open-Meteo.com (CC BY 4.0)", spots, marine, tide: level, wind }));
// A short line for the run's log: the wind of the first hour at each spot.
const C = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
console.log(spots.map((p, i) => p.name + " " + C[Math.round(wind[i].hourly.wind_direction_10m[0] / 22.5) % 16] + " " + Math.round(wind[i].hourly.wind_speed_10m[0]) + " kn").join(" | "));
