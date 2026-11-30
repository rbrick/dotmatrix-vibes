// Paint a picture: frame an uploaded picture at 64×32, then paint it or show
// it. The section renders the controls (found by id here), then calls
// setupPicture once.
import { call, setPanel } from "../lib/api.js";

const $ = id => document.getElementById(id);

export function setupPicture() {
  const W = 64, H = 32, S = 4; // S×S picture samples are averaged per LED
  const prev = $("upprev"), pctx = prev.getContext("2d");
  const work = document.createElement("canvas");
  work.width = W * S; work.height = H * S;
  const wctx = work.getContext("2d", { willReadFrequently: true });
  let img = null, cx = 0.5, cy = 0.5; // centre of the crop, as fractions of the picture

  // Don't go by file.type: browsers and apps often give JPEGs (and others) an
  // empty or odd type. Just try to decode whatever was chosen.
  function load(file) {
    if (!file) { alert("That didn't include a picture file. Save the picture, then choose or drop the file."); return; }
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(url);
      if (!im.naturalWidth || !im.naturalHeight) { im.onerror(); return; }
      img = im; cx = cy = 0.5; $("upzoom").value = 1;
      $("uppaint").disabled = $("upshow").disabled = false;
      draw();
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      const heic = /\.hei[cf]$/i.test(file.name) || /hei[cf]/i.test(file.type);
      alert(`This browser can't read ${file.name || "that picture"}` +
        (heic ? ". It's a HEIC photo: export it as JPEG first, or use Safari." : ". Try a JPEG, PNG, GIF or WebP."));
    };
    im.src = url;
  }

  // The part of the picture that fills the panel: the biggest 2:1 rectangle,
  // made smaller by zoom, centred on (cx, cy) but kept inside the picture.
  function cropRect() {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const w = Math.min(iw, ih * 2) / Number($("upzoom").value), h = w / 2;
    const x = Math.max(0, Math.min(iw - w, cx * iw - w / 2)), y = Math.max(0, Math.min(ih - h, cy * ih - h / 2));
    cx = (x + w / 2) / iw; cy = (y + h / 2) / ih;
    return [x, y, w, h];
  }

  function draw() {
    if (!img) return;
    const fit = $("upframe").value === "fit";
    prev.classList.toggle("fit", fit);
    $("upzoom").disabled = fit;
    wctx.fillStyle = "#000"; wctx.fillRect(0, 0, W * S, H * S);
    wctx.imageSmoothingEnabled = true; wctx.imageSmoothingQuality = "high";
    if (fit) {
      const k = Math.min(W * S / img.naturalWidth, H * S / img.naturalHeight);
      const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
      wctx.drawImage(img, (W * S - dw) / 2, (H * S - dh) / 2, dw, dh);
    } else {
      const [x, y, w, h] = cropRect();
      wctx.drawImage(img, x, y, w, h, 0, 0, W * S, H * S);
    }
    // Average each LED's samples, then lift dark tones and adjust colour,
    // as paintpanel does.
    const src = wctx.getImageData(0, 0, W * S, H * S).data, out = pctx.createImageData(W, H);
    const gamma = 1 - Number($("upbright").value) / 200, sat = Number($("upsat").value) / 100;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0;
      for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
        const i = ((y * S + dy) * W * S + x * S + dx) * 4;
        r += src[i]; g += src[i + 1]; b += src[i + 2];
      }
      r /= S * S; g /= S * S; b /= S * S;
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      const f = v => 255 * Math.pow(Math.min(255, Math.max(0, l + (v - l) * sat)) / 255, gamma);
      out.data.set([f(r), f(g), f(b), 255], (y * W + x) * 4);
    }
    pctx.putImageData(out, 0, 0);
  }

  // Move the crop by a distance on screen.
  function pan(fromCx, fromCy, dxScreen, dyScreen) {
    const [, , w] = cropRect(), k = w / prev.clientWidth;
    cx = fromCx - dxScreen * k / img.naturalWidth;
    cy = fromCy - dyScreen * k / img.naturalHeight;
    draw();
  }
  let drag = null;
  prev.addEventListener("pointerdown", e => {
    if (!img || $("upframe").value === "fit") return;
    prev.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, cx, cy };
  });
  prev.addEventListener("pointermove", e => { if (drag) pan(drag.cx, drag.cy, e.clientX - drag.x, e.clientY - drag.y); });
  for (const ev of ["pointerup", "pointercancel"]) prev.addEventListener(ev, () => { drag = null; });
  prev.addEventListener("keydown", e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d || !img || $("upframe").value === "fit") return;
    e.preventDefault();
    const step = prev.clientWidth / 32; // two LEDs
    pan(cx, cy, -d[0] * step, -d[1] * step);
  });

  $("upfile").addEventListener("change", () => load($("upfile").files[0]));
  const card = $("upcard");
  card.addEventListener("dragover", e => { e.preventDefault(); card.classList.add("drop"); });
  card.addEventListener("dragleave", () => card.classList.remove("drop"));
  card.addEventListener("drop", e => { e.preventDefault(); card.classList.remove("drop"); load(e.dataTransfer.files[0]); });
  for (const id of ["upframe", "upzoom", "upbright", "upsat"]) $(id).addEventListener("input", draw);

  const png = () => new Promise(ok => prev.toBlob(ok, "image/png"));
  const base64 = blob => new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result.split(",")[1]); fr.readAsDataURL(blob); });
  $("uppaint").addEventListener("click", async () => {
    call("/api/paint", { seconds: Number($("upsecs").value) || 30, image: await base64(await png()) });
  });
  $("upshow").addEventListener("click", async () => {
    const r = await fetch("/api/image", { method: "POST", headers: { "Content-Type": "image/png" }, body: await png() });
    if (!r.ok) { alert(await r.text()); return; }
    setPanel(await r.json());
  });
}
