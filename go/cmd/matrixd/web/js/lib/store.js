// Every display's settings, in the shape its API takes, shared by its section
// and the rotation. useSettings(mode) binds a section to them; specFor(mode)
// is what to send; loadSpec(state) fills them from what the panel shows.
import { useEffect, useState } from "../../vendor/preact-htm.js";

export const settings = {
  text: { text: "", color: "#ffffff", background: "#000000", scroll: "auto", align: "center", speed: 24 },
  prayer: { method: "ISNA", clock24: false, timezone: "" },
  weather: { refresh: 600, preview: "", weatherPreview: "" },
  planet: { body: "saturn", speed: 1, label: true },
  pokemon: { pokemon: "", shiny: false, label: true },
  solarsystem: { speed: 0, label: true },
  minecraft: { address: "", icon: "grass", refresh: 5 },
  starfront: { building: 0, refresh: 15 },
  bytes: { refresh: 30 },
  citizen: { id: "", season: 1, zoom: true, label: true },
  moon: { south: false },
  aurora: { speed: 1 },
  aquarium: {},
  fractal: { set: "both", speed: 1 },
  gallery: { paint: 30, dwell: 90, shuffle: true, label: true, paintings: undefined },
  location: { lat: "", long: "" },
  paint: { seconds: 30 }, // Watch it painted, under Saved scenes
};

const watchers = new Set();
const changed = () => { for (const w of watchers) w(n => n + 1); };

// set merges a patch into a mode's settings.
export function set(mode, patch) {
  settings[mode] = { ...settings[mode], ...patch };
  if (mode === "location") {
    const { lat, long } = settings.location;
    // A southern latitude shows the Moon as seen from the south.
    if ("lat" in patch && lat !== "") settings.moon = { ...settings.moon, south: Number(lat) < 0 };
    if (lat !== "" && long !== "")
      try { localStorage.setItem("matrix-location", JSON.stringify({ lat: Number(lat), long: Number(long) })); } catch {}
  }
  changed();
}

// useSettings returns a mode's settings and a function that updates some of them.
export function useSettings(mode) {
  const [, tick] = useState(0);
  useEffect(() => { watchers.add(tick); return () => watchers.delete(tick); }, []);
  return [settings[mode], patch => set(mode, patch)];
}

try {
  const saved = JSON.parse(localStorage.getItem("matrix-location"));
  if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.long)) settings.location = { lat: saved.lat, long: saved.long };
} catch {}

// location returns the shared location, or throws a message saying to set it.
export function location() {
  const { lat, long } = settings.location;
  const ok = (v, lim) => v !== "" && Number.isFinite(Number(v)) && Math.abs(Number(v)) <= lim;
  if (!ok(lat, 90) || !ok(long, 180)) throw "Set a valid latitude and longitude under Weather → Location first.";
  return { lat: Number(lat), long: Number(long) };
}

// specFor is the request body that shows mode with its settings: on its own,
// or (with seconds) as a rotation view that turns over every seconds.
export function specFor(mode, seconds) {
  const s = settings[mode];
  switch (mode) {
    case "weather": case "prayer": return { ...s, ...location() };
    case "planet": return seconds ? { ...s, dwell: seconds } : s;
    case "pokemon": return { ...s, pokemon: s.pokemon || "random", ...(seconds && { dwell: seconds }) };
    case "citizen": {
      const random = !(Number(s.id) > 0);
      return { season: Number(s.season) || (random ? 0 : 1), id: random ? 0 : Number(s.id), zoom: s.zoom, label: s.label, dwell: seconds || 20 };
    }
    case "gallery": return seconds ? { ...s, dwell: Math.max(seconds, (s.paint || 30) + 5) } : s;
    case "minecraft":
      if (!s.address.trim()) throw "Enter a server address under Servers → Minecraft server first.";
      return s;
  }
  return s;
}

// The rotation's views: label, default seconds and whether it's ticked.
export const views = [
  ["weather", "Weather scene", 60, false], ["prayer", "Prayer times", 180, true], ["planet", "Planet", 20, true],
  ["moon", "Moon phase", 20, true], ["minecraft", "Minecraft server", 20, false], ["starfront", "Starfront roofs", 20, false],
  ["bytes", "$BYTES price", 15, false], ["citizen", "Neo Tokyo Citizen (random if no number)", 20, false],
  ["solarsystem", "Solar system", 30, false], ["aquarium", "Aquarium", 60, false],
  ["gallery", "Art gallery (one painting a turn)", 90, false], ["aurora", "Northern lights", 60, false],
  ["fractal", "Fractals", 60, false], ["pokemon", "Pokémon (random if no name)", 20, false], ["text", "Text", 20, false],
].map(([mode, label, seconds, on]) => ({ mode, label, seconds, on }));
settings.rotation = Object.fromEntries(views.map(v => [v.mode, { on: v.on, seconds: v.seconds }]));

// loadSpec fills the settings from a saved view: what the panel shows, a
// rotation's views, or a saved scene.
export function loadSpec(s) {
  if (!s) return;
  for (const mode of Object.keys(settings)) {
    const v = s[mode];
    if (!v || typeof v !== "object" || mode === "rotation" || mode === "location" || mode === "paint") continue;
    if (mode === "pokemon" && v.pokemon === "random") { set(mode, { ...v, pokemon: settings.pokemon.pokemon }); continue; }
    if (mode === "citizen") { set(mode, { ...v, id: v.id || "" }); continue; }
    if (mode === "prayer" || mode === "weather") set("location", { lat: v.lat, long: v.long });
    set(mode, v);
  }
  if (s.rotation) {
    const rot = Object.fromEntries(views.map(v => [v.mode, { ...settings.rotation[v.mode], on: false }]));
    for (const it of s.rotation.items) {
      loadSpec(it);
      rot[it.mode] = { on: true, seconds: it.seconds };
    }
    set("rotation", rot);
  }
}
