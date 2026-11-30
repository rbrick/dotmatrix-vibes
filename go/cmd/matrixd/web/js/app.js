// The control page: the status line, the live preview, and the tabs of
// sections. Each section is a component in js/sections; the components they're
// built from are in js/lib/ui.js.
import { html, render, useEffect, useRef, useState } from "../vendor/preact-htm.js";
import { call, setPanel, usePanel } from "./lib/api.js";
import { loadSpec } from "./lib/store.js";
import { attach } from "./canvas/preview.js";
import { Scenes, Text } from "./sections/display.js";
import { Paint, Picture } from "./sections/paint.js";
import { Gallery } from "./sections/gallery.js";
import { Location, Prayer, Weather } from "./sections/weather.js";
import { Aquarium, Aurora, Fractals, Moon, Planets, SolarSystem } from "./sections/space.js";
import { Pokemon } from "./sections/pokemon.js";
import { Minecraft, Starfront } from "./sections/servers.js";
import { NeoTokyo } from "./sections/neotokyo.js";
import { Rotation } from "./sections/rotation.js";
import { Connect4 } from "./sections/connect4.js";
import { Controllers } from "./sections/controllers.js";
import { Update } from "./sections/update.js";

// The tabs and their sections, in order. Each section gets active=true while its tab is open.
const tabs = [
  ["Display", [Text, Scenes]],
  ["Paint", [Paint, Picture, Gallery]],
  ["Weather", [Location, Prayer, Weather]],
  ["Space", [Planets, SolarSystem, Moon, Aurora, Aquarium]],
  ["Fractals", [Fractals]],
  ["Pokémon", [Pokemon]],
  ["Servers", [Minecraft, Starfront]],
  ["Neo Tokyo", [NeoTokyo]],
  ["Rotation", [Rotation]],
  ["Games", [Connect4]],
  ["Controllers", [Controllers]],
  ["Update", [Update]],
];
const names = tabs.map(([name]) => name);

function Status() {
  const s = usePanel();
  if (!s) return html`<p id="status">connecting…</p>`;
  return html`<p id="status" class=${s.connected ? "ok" : "bad"}>
    ${s.connected ? `connected on ${s.port}` : `not connected${s.error ? ": " + s.error : ""}`}</p>`;
}

function Preview() {
  const box = useRef(), canvas = useRef();
  useEffect(() => { attach(canvas.current, box.current); }, []);
  return html`<div id="preview" ref=${box} aria-label="Live preview of the panel" role="img"><canvas id="led" ref=${canvas}></canvas></div>`;
}

const savedTab = (() => { try { return sessionStorage.getItem("matrix-tab"); } catch { return null; } })();

function App() {
  const [tab, setTab] = useState(names.includes(savedTab) ? savedTab : "Display");
  const open = name => { setTab(name); try { sessionStorage.setItem("matrix-tab", name); } catch {} };
  useEffect(() => {
    // Fill the forms from what the panel shows, then keep its status fresh.
    call("/api/state").then(s => { loadSpec(s); if (!savedTab && s && s.mode === "weather") open("Weather"); });
    const t = setInterval(() => fetch("/api/state").then(r => r.ok && r.json()).then(setPanel).catch(() => {}), 2000);
    return () => clearInterval(t);
  }, []);
  const keys = e => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const i = names.indexOf(tab), n = names.length;
    const next = names[e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (i + (e.key === "ArrowRight" ? 1 : n - 1)) % n];
    open(next);
    document.getElementById(`tab-${next}`)?.focus();
  };
  return html`
    <h1>LED Matrix</h1>
    <${Status} />
    <${Preview} />
    <nav id="tabs" aria-label="Display controls" role="tablist" onKeyDown=${keys}>
      ${names.map(name => html`<button type="button" role="tab" id=${`tab-${name}`} aria-selected=${String(name === tab)}
        tabindex=${name === tab ? 0 : -1} onClick=${() => open(name)}>${name}</button>`)}
    </nav>
    ${tabs.map(([name, sections]) => html`<section class="tab-panel" role="tabpanel" aria-labelledby=${`tab-${name}`} hidden=${name !== tab}>
      ${sections.map(S => html`<${S} active=${name === tab} />`)}
    </section>`)}`;
}

render(html`<${App} />`, document.querySelector("main"));
