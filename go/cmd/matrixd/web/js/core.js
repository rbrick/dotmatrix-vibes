// Shared helpers: $, the tabs, the status line, the live preview and call().

const $ = id => document.getElementById(id);

// Keep related controls on one tab without changing their existing forms or IDs.
const groups = { Text: "Display", "Saved scenes": "Display", Paint: "Paint", "Paint a picture": "Paint", "Art gallery": "Paint", Location: "Weather", "Prayer times": "Weather", "Weather scene": "Weather",
  Planets: "Space", "Solar system": "Space", "Moon phase": "Space", "Northern lights": "Space", Aquarium: "Space", Fractals: "Fractals", Pokémon: "Pokémon",
  "Minecraft server": "Servers", "Starfront roofs": "Servers", "Neo Tokyo": "Neo Tokyo", Rotation: "Rotation", "Connect 4": "Games",
  "Bluetooth controllers": "Controllers", "Software update": "Update" };
const panels = {}, tabButtons = {}, main = document.querySelector("main");
let currentPanel;
for (const node of [...main.children].slice(4)) {
  if (node.tagName === "H2") {
    const name = groups[node.textContent];
    if (!name) throw new Error(`Unassigned tab for ${node.textContent}`);
    if (!panels[name]) {
      const panel = document.createElement("section"), button = document.createElement("button");
      panel.id = `tab-${Object.keys(panels).length}`; panel.className = "tab-panel"; panel.role = "tabpanel";
      button.type = "button"; button.textContent = name; button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", panel.id); panel.setAttribute("aria-labelledby", `${panel.id}-button`);
      button.id = `${panel.id}-button`;
      $("tabs").append(button); main.append(panel);
      panels[name] = panel; tabButtons[name] = button;
      button.addEventListener("click", () => showTab(name));
    }
    currentPanel = panels[name];
  }
  currentPanel.append(node);
}
function showTab(name) {
  for (const [key, panel] of Object.entries(panels)) {
    panel.hidden = key !== name;
    tabButtons[key].setAttribute("aria-selected", String(key === name));
    tabButtons[key].tabIndex = key === name ? 0 : -1;
  }
  try { sessionStorage.setItem("matrix-tab", name); } catch {}
  document.dispatchEvent(new CustomEvent("tabchange", { detail: name }));
}
$("tabs").addEventListener("keydown", e => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
  e.preventDefault();
  const names = Object.keys(panels), i = names.indexOf(Object.keys(tabButtons).find(k => tabButtons[k] === document.activeElement));
  const next = e.key === "Home" ? 0 : e.key === "End" ? names.length-1 : (i + (e.key === "ArrowRight" ? 1 : names.length-1)) % names.length;
  showTab(names[next]); tabButtons[names[next]].focus();
});
const previousTab = sessionStorage.getItem("matrix-tab");
showTab(panels[previousTab] ? previousTab : "Display");

function render(s) {
  $("status").className = s.connected ? "ok" : "bad";
  $("status").textContent = s.connected ? `connected on ${s.port}` : `not connected${s.error ? ": " + s.error : ""}`;
  return s;
}

// --- Live preview: the panel's frames, drawn as round, glowing LEDs ---
// Paint mode swaps in its own picture (override) and draws a brush cursor
// on top (overlay).
const preview = (() => {
  const W = 64, H = 32, led = $("led"), ctx = led.getContext("2d");
  const src = document.createElement("canvas"); src.width = W; src.height = H;
  const sctx = src.getContext("2d"), img = sctx.createImageData(W, H);
  let frame = null, source = null, staleTimer, override = null, overlay = null, queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; draw(); });
  }
  function size() {
    const r = window.devicePixelRatio || 1, w = led.clientWidth;
    led.width = Math.round(w * r); led.height = Math.round(w / 2 * r);
    draw();
  }
  function draw() {
    const pitch = led.width / W, rad = pitch * 0.4;
    ctx.globalCompositeOperation = "source-over"; ctx.filter = "none";
    ctx.fillStyle = "#050505"; ctx.fillRect(0, 0, led.width, led.height);
    // Unlit LEDs show faintly, as on the real panel.
    ctx.fillStyle = "#161615";
    ctx.beginPath();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      ctx.moveTo((x + 0.5) * pitch + rad, (y + 0.5) * pitch); ctx.arc((x + 0.5) * pitch, (y + 0.5) * pitch, rad, 0, 2 * Math.PI);
    }
    ctx.fill();
    const bright = frame ? frame[0] : 255, rgb = override || (frame && frame[1]);
    if (rgb) lights(bright, rgb);
    if (overlay) overlay(ctx, pitch);
  }
  function lights(bright, rgb) {
    const pitch = led.width / W, rad = pitch * 0.4;
    // Emulate the panel: the driver (rpi-rgb-led-matrix) maps each of the
    // 16 levels through the CIE 1931 lightness curve, scaled by brightness,
    // so the dim levels come out very dim. Show each LED relative to white
    // at that brightness (eyes adapt to a glowing panel), dimmed a little as
    // the brightness setting drops.
    const pct = Math.floor(bright * 99 / 255) + 1;
    const cie = v => { v = v * pct / 255; return v <= 8 ? v / 902.3 : ((v + 16) / 116) ** 3; };
    const white = cie(255), dim = 0.55 + 0.45 * pct / 100;
    const out = v => 255 * (cie(v) / white) ** (1 / 2.2) * dim;
    for (let i = 0, j = 0; i < W * H; i++, j += 3) {
      img.data[i * 4] = out(rgb[j]); img.data[i * 4 + 1] = out(rgb[j + 1]); img.data[i * 4 + 2] = out(rgb[j + 2]); img.data[i * 4 + 3] = 255;
    }
    sctx.putImageData(img, 0, 0);
    // Light spilling around each LED.
    ctx.globalCompositeOperation = "lighter";
    ctx.imageSmoothingEnabled = true;
    ctx.filter = `blur(${pitch * 0.9}px)`; ctx.globalAlpha = 0.7;
    ctx.drawImage(src, 0, 0, led.width, led.height);
    ctx.filter = "none"; ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
      if (r + g + b < 6) continue;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath(); ctx.arc((x + 0.5) * pitch, (y + 0.5) * pitch, rad, 0, 2 * Math.PI); ctx.fill();
    }
  }
  function connect() {
    if (source) return;
    source = new EventSource("/api/frame/stream");
    source.onmessage = e => {
      const comma = e.data.indexOf(",");
      const bin = atob(e.data.slice(comma + 1)), rgb = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) rgb[i] = bin.charCodeAt(i);
      frame = [Number(e.data.slice(0, comma)), rgb];
      $("preview").classList.remove("stale");
      clearTimeout(staleTimer);
      schedule();
    };
    // EventSource reconnects by itself; grey the picture out meanwhile.
    source.onerror = () => { staleTimer = setTimeout(() => $("preview").classList.add("stale"), 3000); };
  }
  function disconnect() { if (source) { source.close(); source = null; } }
  document.addEventListener("visibilitychange", () => document.hidden ? disconnect() : connect());
  new ResizeObserver(size).observe(led);
  connect();
  return {
    canvas: led,
    latest: () => frame && frame[1], // 64×32 RGB at the panel's 16 levels
    setOverride(rgb) { override = rgb; schedule(); },
    setOverlay(fn) { overlay = fn; schedule(); },
    redraw: schedule,
  };
})();

async function call(path, body) {
  const r = await fetch(path, body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) { alert(await r.text()); return; }
  return render(await r.json());
}
