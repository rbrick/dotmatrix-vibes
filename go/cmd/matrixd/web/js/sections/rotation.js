// The Rotation tab: take turns showing the ticked views, each with the
// settings from its own section.
import { html } from "../../vendor/preact-htm.js";
import { call } from "../lib/api.js";
import { specFor, useSettings, views } from "../lib/store.js";
import { Button, Buttons, Card, Check, Hint, Section } from "../lib/ui.js";

export function Rotation() {
  const [rot, set] = useSettings("rotation");
  const update = (mode, patch) => set({ [mode]: { ...rot[mode], ...patch } });
  const start = () => {
    const items = [];
    try {
      for (const v of views) {
        const { on, seconds } = rot[v.mode];
        if (on) items.push({ mode: v.mode, seconds: Number(seconds), [v.mode]: specFor(v.mode, Number(seconds)) });
      }
    } catch (err) { alert(err); return; }
    if (!items.length) { alert("Tick at least one view."); return; }
    call("/api/rotation", { items });
  };
  return html`<${Section} title="Rotation">
    <${Card} onSubmit=${start}>
      <${Hint}>Takes turns showing the ticked views, using each one's settings from its own section.<//>
      <div class="ui-list">
        ${views.map(v => html`<div class="ui-item">
          <${Check} label=${v.label} checked=${rot[v.mode].on} onChange=${on => update(v.mode, { on })} />
          <label class="ui-seconds"><input type="number" min="1" max="86400" step="1" value=${rot[v.mode].seconds}
            aria-label=${`${v.label} seconds`} onInput=${e => update(v.mode, { seconds: e.target.value })} /> s</label>
        </div>`)}
      </div>
      <${Buttons}><${Button} primary>Start rotation<//><//>
    <//>
  <//>`;
}
