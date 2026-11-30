// Paint: draw on the live preview, sending each change to the panel. The
// Paint section renders the controls (found by id here), then calls
// setupPaint once; setActive(true) while the Paint tab is open.
import { live } from "../lib/live.js";

const $ = id => document.getElementById(id);

export function setupPaint(preview) {
  const W = 64, H = 32, led = preview.canvas;
  let buf = null;       // the picture, W×H×3 at full 8 bits; null until the first edit
  let base = null;      // what the server has: buf without the changes not sent yet
  let stroke = null;    // the stroke being drawn: pixel index -> its colour before the stroke
  let active = false, tool = "brush", stamp = null, hover = null, drag = null;
  let drawing = false, last = null, sprayTimer = null, hue = 0;
  const undo = [], redo = [];

  // What the panel shows for a colour (matrix.Quantize), as 0-255 in 16 steps.
  const lin = v => 15 * (v / 255) ** 2.2;
  function quantize(r, g, b) {
    const m = Math.max(r, g, b), top = Math.round(lin(m));
    if (top === 0) {
      if (m < 16) return [0, 0, 0];
      const d = v => v * 2 >= m ? 17 : 0;
      return [d(r), d(g), d(b)];
    }
    const level = v => Math.round(lin(v) / lin(m) * top) * 17;
    return [level(r), level(g), level(b)];
  }
  // A colour that quantizes back to a panel level, to paint over what's showing.
  const unlevel = v => v ? Math.round(255 * (v / 255) ** (1 / 2.2)) : 0;
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const toHex = c => "#" + c.map(v => v.toString(16).padStart(2, "0")).join("");
  const at = (x, y) => (y * W + x) * 3;
  const get = (x, y) => [buf[at(x, y)], buf[at(x, y) + 1], buf[at(x, y) + 2]];
  const shown = (x, y) => quantize(...get(x, y)).join();

  // Every page paints on one picture kept by matrixd (see live.go): this page
  // sends only the pixels it changes, and merges in other pages' strokes, so
  // pages painting at once add to each other's work instead of replacing it.
  function start() {
    if (buf) return;
    // Until the painting arrives from matrixd, start from what the panel shows.
    buf = new Uint8ClampedArray(W * H * 3);
    const shown = preview.latest();
    if (shown) for (let i = 0; i < buf.length; i++) buf[i] = unlevel(shown[i]);
    base = buf.slice();
  }
  function begin() {
    start();
    stroke = new Map();
    undo.push(stroke);
    if (undo.length > 50) undo.shift();
    redo.length = 0;
    buttons();
  }
  function show() {
    const q = new Uint8Array(W * H * 3);
    for (let i = 0; i < buf.length; i += 3) q.set(quantize(buf[i], buf[i + 1], buf[i + 2]), i);
    preview.setOverride(q);
  }
  function changed() { show(); send(); }
  function buttons() { $("pundo").disabled = !undo.length; $("predo").disabled = !redo.length; }

  // send sends the pixels that differ from what matrixd has, noting each
  // one's earlier colour in the stroke (for undo).
  function send() {
    const recs = [];
    for (let i = 0, j = 0; i < W * H; i++, j += 3) {
      if (buf[j] === base[j] && buf[j + 1] === base[j + 1] && buf[j + 2] === base[j + 2]) continue;
      if (stroke && !stroke.has(i)) stroke.set(i, [base[j], base[j + 1], base[j + 2]]);
      recs.push(i & 255, i >> 8, buf[j], buf[j + 1], buf[j + 2]);
    }
    if (!recs.length || !live.paint(Uint8Array.from(recs))) return; // offline: kept, sent with the next change
    base.set(buf);
  }
  // Other pages' strokes, and the whole painting when this page starts.
  live.on("paint", recs => {
    if (!buf) return;
    for (let k = 0; k + 5 <= recs.length; k += 5) {
      const j = (recs[k] | recs[k + 1] << 8) * 3;
      buf.set(recs.subarray(k + 2, k + 5), j); base.set(recs.subarray(k + 2, k + 5), j);
    }
    if (active) show();
  });
  live.on("canvas", rgb => {
    if (!active) return;
    buf = Uint8ClampedArray.from(rgb); base = buf.slice();
    show();
  });
  // After reconnecting (say the page was hidden), send what was painted
  // meanwhile, then take the painting, which then includes it.
  live.on("open", () => { if (!active) return; if (buf) send(); live.requestCanvas(); });

  // Drawing. Everything goes through plot, which also mirrors when asked.
  function plot(x, y, c) {
    for (const px of $("pmirror").checked && x !== W - 1 - x ? [x, W - 1 - x] : [x]) {
      if (px < 0 || px >= W || y < 0 || y >= H) continue;
      buf.set(c, at(px, y));
    }
  }
  function footprint(cx, cy) {
    const s = Number($("psize").value), c = (s - 1) / 2, lim = (s / 2) ** 2 * 0.8, cells = [];
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      if ($("pshape").value === "round" && (i - c) ** 2 + (j - c) ** 2 > lim) continue;
      cells.push([cx + i - Math.floor(c), cy + j - Math.floor(c)]);
    }
    return cells;
  }
  function hsv(h) {
    const f = n => { const k = (n + h / 60) % 6; return Math.round(255 * (1 - Math.max(0, Math.min(k, 4 - k, 1)))); };
    return [f(5), f(3), f(1)];
  }
  function dab(x, y) {
    let c = hex($("pcolor").value);
    if (tool === "eraser") c = [0, 0, 0];
    if (tool === "rainbow") { c = hsv(hue); hue = (hue + 9) % 360; }
    for (const [px, py] of footprint(x, y)) plot(px, py, c);
  }
  function spray() {
    if (!last) return;
    const r = Number($("psize").value) + 1, c = hex($("pcolor").value);
    for (let n = 0; n < r; n++) {
      const a = Math.random() * 2 * Math.PI, d = r * Math.sqrt(Math.random());
      plot(Math.round(last[0] + d * Math.cos(a)), Math.round(last[1] + d * Math.sin(a)), c);
    }
    changed();
  }
  function line([x0, y0], [x1, y1]) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      dab(x0, y0);
      if (x0 === x1 && y0 === y1) return;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // Fills the area of the same colour, as the panel shows it, around a pixel.
  function flood(x, y, c) {
    const target = shown(x, y);
    if (target === quantize(...c).join()) return;
    const seen = new Uint8Array(W * H), stack = [[x, y]];
    while (stack.length) {
      const [px, py] = stack.pop();
      if (px < 0 || px >= W || py < 0 || py >= H || seen[py * W + px] || shown(px, py) !== target) continue;
      seen[py * W + px] = 1;
      buf.set(c, at(px, py));
      stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
  }
  function stampCells(sprite, cx, cy) {
    const k = Number($("pescale").value), h = sprite.length * k, w = sprite[0].length * k, cells = [];
    const x0 = cx - Math.floor(w / 2), y0 = cy - Math.floor(h / 2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = sprite[Math.floor(y / k)][Math.floor(x / k)];
      if (c) cells.push([x0 + x, y0 + y, c]);
    }
    return cells;
  }
  function stampAt(sprite, x, y) {
    begin();
    for (const [px, py, c] of stampCells(sprite, x, y)) plot(px, py, c);
    changed();
  }

  // The brush outline, or the emoji about to be stamped, over the picture.
  function overlay(ctx, pitch) {
    const mirror = $("pmirror").checked, draft = drag && drag.over ? drag : (tool === "stamp" && stamp && hover ? { sprite: stamp.sprite, over: hover } : null);
    ctx.save();
    if (draft) {
      ctx.globalAlpha = 0.75;
      for (const [x, y, c] of stampCells(draft.sprite, ...draft.over)) for (const px of mirror ? [x, W - 1 - x] : [x]) {
        ctx.fillStyle = toHex(c);
        ctx.beginPath(); ctx.arc((px + 0.5) * pitch, (y + 0.5) * pitch, pitch * 0.42, 0, 2 * Math.PI); ctx.fill();
      }
    } else if (hover && tool !== "stamp") {
      const cells = ["fill", "picker"].includes(tool) ? [hover] : footprint(...hover);
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = Math.max(1, pitch * 0.12);
      for (const [x, y] of cells) for (const px of mirror && tool !== "picker" ? [x, W - 1 - x] : [x])
        ctx.strokeRect(px * pitch + 1, y * pitch + 1, pitch - 2, pitch - 2);
    }
    ctx.restore();
  }

  function pixelAt(e) {
    const r = led.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * W), y = Math.floor((e.clientY - r.top) / r.height * H);
    return x >= 0 && x < W && y >= 0 && y < H ? [x, y] : null;
  }
  led.addEventListener("pointerdown", e => {
    if (!active || e.button > 0) return;
    const p = pixelAt(e); if (!p) return;
    e.preventDefault();
    led.setPointerCapture(e.pointerId);
    hover = p;
    switch (tool) {
      case "fill": begin(); flood(...p, hex($("pcolor").value)); if ($("pmirror").checked) flood(W - 1 - p[0], p[1], hex($("pcolor").value)); changed(); return;
      case "picker": start(); setColor(toHex(get(...p))); setTool("brush"); return;
      case "stamp": if (stamp) stampAt(stamp.sprite, ...p); return;
    }
    begin();
    drawing = true; last = p;
    if (tool === "spray") { spray(); sprayTimer = setInterval(spray, 40); }
    else { dab(...p); changed(); }
  });
  led.addEventListener("pointermove", e => {
    if (!active) return;
    const p = pixelAt(e);
    hover = p;
    if (drawing && p) {
      if (tool !== "spray") { line(last, p); changed(); }
      last = p;
    }
    preview.redraw();
  });
  const stop = () => { drawing = false; last = null; clearInterval(sprayTimer); };
  led.addEventListener("pointerup", stop);
  led.addEventListener("pointercancel", stop);
  led.addEventListener("pointerleave", () => { if (!drawing) { hover = null; preview.redraw(); } });

  // Tools, colours and buttons.
  function setTool(t) {
    tool = t;
    for (const b of $("ptools").children) b.setAttribute("aria-checked", String(b.dataset.tool === t));
    preview.redraw();
  }
  for (const b of $("ptools").children) {
    b.setAttribute("role", "radio");
    b.addEventListener("click", () => setTool(b.dataset.tool));
  }
  setTool("brush");
  function setColor(c) {
    $("pcolor").value = c;
    for (const b of $("pswatches").children) b.setAttribute("aria-pressed", String(b.dataset.color === c));
  }
  for (const c of ["#ff3b30", "#ff9500", "#ffd60a", "#7cff00", "#00c853", "#00e5ff", "#2962ff", "#aa00ff", "#ff4fa3", "#ffffff", "#8e8e93", "#8b4513", "#000000"]) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.color = c; b.style.background = c; b.title = c; b.setAttribute("aria-label", c);
    b.addEventListener("click", () => { setColor(c); if (["eraser", "picker"].includes(tool)) setTool("brush"); });
    $("pswatches").append(b);
  }
  $("pcolor").addEventListener("input", () => setColor($("pcolor").value));
  setColor($("pcolor").value);
  for (const id of ["psize", "pshape", "pescale", "pmirror"]) $(id).addEventListener("change", preview.redraw);

  // Undo and redo put back this page's own strokes, pixel by pixel, leaving
  // other pages' strokes alone.
  function history(from, to) {
    if (!from.length) return;
    start();
    const entry = from.pop(), back = new Map();
    for (const [i, colour] of entry) { back.set(i, get(i % W, Math.floor(i / W))); buf.set(colour, i * 3); }
    to.push(back);
    stroke = null;
    buttons(); changed();
  }
  $("pundo").addEventListener("click", () => history(undo, redo));
  $("predo").addEventListener("click", () => history(redo, undo));
  $("pfillall").addEventListener("click", () => {
    begin();
    const c = hex($("pcolor").value);
    for (let i = 0; i < buf.length; i += 3) buf.set(c, i);
    changed();
  });
  $("pblank").addEventListener("click", () => { begin(); buf.fill(0); changed(); });
  document.addEventListener("keydown", e => {
    if (!active || e.target.closest("input, textarea, select")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      e.shiftKey ? history(redo, undo) : history(undo, redo);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = { b: "brush", s: "spray", r: "rainbow", e: "eraser", f: "fill", i: "picker", t: "stamp" }[e.key.toLowerCase()];
    if (t) setTool(t);
  });

  // Emoji: drag one onto the picture, or tap it to stamp with.
  const ghost = document.createElement("div");
  ghost.id = "pghost"; ghost.hidden = true; document.body.append(ghost);
  function selectEmoji(e, tile) {
    const same = stamp === e;
    stamp = same ? null : e;
    for (const b of $("pemoji").children) b.setAttribute("aria-pressed", String(!same && b === tile));
    if (stamp) setTool("stamp");
  }
  fetch("/api/emoji").then(r => r.json()).then(list => {
    for (const e of list) {
      e.sprite = e.pixels.map(row => row.map(c => c ? hex(c) : null));
      const tile = document.createElement("button"), c = document.createElement("canvas");
      tile.type = "button"; tile.title = `:${e.name}:`; tile.setAttribute("aria-label", e.name.replaceAll("_", " "));
      c.width = e.sprite[0].length; c.height = e.sprite.length;
      const cx = c.getContext("2d");
      e.sprite.forEach((row, y) => row.forEach((p, x) => { if (p) { cx.fillStyle = toHex(p); cx.fillRect(x, y, 1, 1); } }));
      tile.append(c);
      tile.addEventListener("pointerdown", ev => {
        if (ev.button > 0) return;
        ev.preventDefault();
        tile.setPointerCapture(ev.pointerId);
        drag = { emoji: e, sprite: e.sprite, x: ev.clientX, y: ev.clientY, moved: false, over: null };
      });
      tile.addEventListener("pointermove", ev => {
        if (!drag || drag.emoji !== e) return;
        if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 5) return;
        drag.moved = true;
        drag.over = active ? pixelAt(ev) : null;
        ghost.textContent = e.char;
        ghost.hidden = !!drag.over;
        ghost.style.left = ev.clientX + "px"; ghost.style.top = ev.clientY + "px";
        preview.redraw();
      });
      const drop = ev => {
        if (!drag || drag.emoji !== e) return;
        const d = drag;
        drag = null; ghost.hidden = true;
        if (!d.moved) selectEmoji(e, tile);
        else if (ev.type === "pointerup" && d.over) stampAt(e.sprite, ...d.over);
        preview.redraw();
      };
      tile.addEventListener("pointerup", drop);
      tile.addEventListener("pointercancel", drop);
      tile.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); selectEmoji(e, tile); } });
      $("pemoji").append(tile);
    }
  });

  // Paint mode is on while the Paint tab is open. Leaving it lets the preview
  // follow the panel again; the next stroke starts from whatever is showing.
  function setActive(on) {
    if (on === active) return;
    active = on;
    $("preview").classList.toggle("painting", on);
    if (!on) { stop(); buf = base = stroke = null; hover = null; preview.setOverride(null); }
    else live.requestCanvas(); // start from the painting itself, at full colour
    preview.setOverlay(on ? overlay : null);
  }
  return { setActive };
}
