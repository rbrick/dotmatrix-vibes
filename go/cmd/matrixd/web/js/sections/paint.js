// The Paint tab's drawing tools. Their controls keep the ids the canvas code
// (js/canvas) looks up, and are rendered once: the canvas code owns them.
import { html, useEffect, useRef } from "../../vendor/preact-htm.js";
import { whenReady } from "../canvas/preview.js";
import { setupPaint } from "../canvas/paint-tool.js";
import { setupPicture } from "../canvas/picture-tool.js";
import { Hint, Section } from "../lib/ui.js";

const tools = [["brush", "🖌️ Brush", "Brush (B)"], ["spray", "💨 Spray", "Spray can (S)"], ["rainbow", "🌈 Rainbow", "Rainbow brush (R)"],
  ["eraser", "🧽 Eraser", "Eraser (E)"], ["fill", "🪣 Fill", "Fill (F)"], ["picker", "💧 Picker", "Pick a colour from the picture (I)"],
  ["stamp", "⭐ Stamp", "Stamp the chosen emoji (T)"]];

// Paint is on while its tab is open (active): the preview shows the painting.
export function Paint({ active }) {
  const tool = useRef(null);
  useEffect(() => {
    let live = true;
    whenReady().then(p => {
      if (!live || tool.current) return;
      tool.current = setupPaint(p);
      tool.current.setActive(active);
    });
    return () => { live = false; };
  }, []);
  useEffect(() => { if (tool.current) tool.current.setActive(active); }, [active]);
  return html`<${Section} title="Paint">
    <section id="paint" class="card">
      <${Hint}>Paint straight onto the preview above. The first stroke starts from whatever the panel is showing; every change goes to the panel as you draw.<//>
      <div class="tools" role="radiogroup" aria-label="Tool" id="ptools">
        ${tools.map(([t, label, title]) => html`<button type="button" data-tool=${t} title=${title}>${label}</button>`)}
      </div>
      <div class="ui-row">
        <label class="ui-field"><span class="ui-label">Colour</span><input type="color" id="pcolor" value="#ff3b30" /></label>
        <label class="ui-field"><span class="ui-label">Brush size</span>
          <select id="psize"><option value="1">1 px</option><option value="2">2 px</option><option value="3" selected>3 px</option><option value="5">5 px</option><option value="7">7 px</option></select></label>
        <label class="ui-field"><span class="ui-label">Brush tip</span>
          <select id="pshape"><option value="round">Round</option><option value="square">Square</option></select></label>
      </div>
      <div id="pswatches" aria-label="Colour swatches"></div>
      <div>
        <div class="hint" style="margin-bottom:4px">Emoji: drag one onto the picture, or tap one and use Stamp.</div>
        <div id="pemoji" aria-label="Emoji to drag onto the picture"></div>
      </div>
      <div class="ui-row">
        <label class="ui-field"><span class="ui-label">Emoji size</span>
          <select id="pescale"><option value="1">7 px</option><option value="2" selected>14 px</option><option value="3">21 px</option><option value="4">28 px</option></select></label>
        <label class="ui-check" style="align-self:end; padding-bottom:9px"><input type="checkbox" id="pmirror" /><span>Mirror left ↔ right</span></label>
      </div>
      <div class="buttons">
        <button type="button" id="pundo" title="Undo (Ctrl+Z)" disabled>↶ Undo</button>
        <button type="button" id="predo" title="Redo (Ctrl+Shift+Z)" disabled>↷ Redo</button>
        <button type="button" id="pfillall">Fill all</button>
        <button type="button" id="pblank">Blank canvas</button>
      </div>
      <${Hint}>Keep a painting with <b>Save what's showing</b> under Display → Saved scenes.<//>
    </section>
  <//>`;
}

export function Picture() {
  useEffect(() => { setupPicture(); }, []);
  return html`<${Section} title="Paint a picture">
    <section id="upcard" class="card">
      <label class="ui-field"><span class="ui-label">Picture</span>
        <input type="file" id="upfile" accept="image/*,.jpg,.jpeg,.jfif,.png,.gif,.webp,.avif,.bmp,.heic,.heif" /></label>
      <canvas id="upprev" width="64" height="32" tabindex="0" aria-label="What will be painted. Drag, or use the arrow keys, to move the picture."></canvas>
      <${Hint}>Choose a picture, or drop one here. It's shown at the panel's 64×32 LEDs; drag it to choose what fills the panel.<//>
      <div class="ui-row">
        <label class="ui-field"><span class="ui-label">Framing</span>
          <select id="upframe"><option value="fill">Fill the panel</option><option value="fit">Whole picture</option></select></label>
        <label class="ui-field"><span class="ui-label">Zoom</span><input type="range" id="upzoom" min="1" max="4" step="0.05" value="1" /></label>
        <label class="ui-field" title="LEDs show dark tones as black; this lifts them"><span class="ui-label">Brighten</span>
          <input type="range" id="upbright" min="0" max="100" value="40" /></label>
        <label class="ui-field"><span class="ui-label">Colour</span><input type="range" id="upsat" min="50" max="200" value="120" /></label>
      </div>
      <div class="buttons">
        <button type="button" id="uppaint" disabled>🖌 Paint it</button>
        <label class="ui-seconds">in <input type="number" id="upsecs" min="1" max="600" step="1" value="30" aria-label="Painting time in seconds" /> s</label>
        <button type="button" id="upshow" disabled>Show now</button>
      </div>
    </section>
  <//>`;
}
