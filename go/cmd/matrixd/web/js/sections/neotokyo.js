// The Neo Tokyo tab: the $BYTES price and Citizens.
import { html, useState } from "../../vendor/preact-htm.js";
import { call, usePanel } from "../lib/api.js";
import { specFor, useSettings } from "../lib/store.js";
import { Button, Buttons, Card, Check, Checks, Hint, NumberField, Row, Section, SelectField } from "../lib/ui.js";

function bytesStatus(s) {
  if (!s || s.mode !== "bytes") return "";
  const p = s.bytesPrice;
  return !p ? "Checking…" : (p.usd ? `$${p.usd.toFixed(4)} · ${p.eth.toPrecision(3)} ETH · market cap $${Math.round(p.marketCap).toLocaleString()}` : "") +
    (p.error ? ` (can't reach the price API: ${p.error})` : "");
}

export function NeoTokyo() {
  const [b, setB] = useSettings("bytes");
  const [c, setC] = useSettings("citizen");
  const panel = usePanel();
  const [loading, setLoading] = useState(false);
  const citizen = async random => {
    if (!random && !(Number(c.id) > 0)) { alert("Enter a Citizen number."); return; }
    setLoading(true);
    await call("/api/citizen", random ? { ...specFor("citizen"), id: 0, season: Number(c.season) || 0 } : specFor("citizen"));
    setLoading(false);
  };
  const shown = panel && panel.mode === "citizen" && panel.citizenShown;
  return html`<${Section} title="Neo Tokyo">
    <${Card} onSubmit=${() => call("/api/bytes", specFor("bytes"))}>
      <${SelectField} label="$BYTES price update" value=${b.refresh} onChange=${v => setB({ refresh: Number(v) })}
        options=${[["10", "Every 10 s"], ["30", "Every 30 s"], ["60", "Every minute"], ["300", "Every 5 min"]]} />
      <${Buttons}><${Button} primary>Show $BYTES price<//><//>
      <${Hint}>${bytesStatus(panel)}<//>
    <//>
    <${Card} onSubmit=${() => citizen(false)} style="margin-top: 12px">
      <${Row}>
        <${NumberField} label="Citizen number" min="1" placeholder="2648" value=${c.id} onInput=${id => setC({ id })} />
        <${SelectField} label="Season" value=${c.season} onChange=${v => setC({ season: Number(v) })}
          options=${[["1", "Season 1"], ["2", "Season 2"], ["0", "Either (random only)"]]} />
      <//>
      <${Checks}>
        <${Check} label="Zoom in on the face" checked=${c.zoom} onChange=${zoom => setC({ zoom })} />
        <${Check} label="Show number" checked=${c.label} onChange=${label => setC({ label })} />
      <//>
      <${Buttons}>
        <${Button} primary>Show Citizen<//>
        <${Button} onClick=${() => citizen(true)}>Random (new one every 20s)<//>
      <//>
      <${Hint}>${loading ? "Loading… (a new Citizen takes a few seconds to render)" : shown ? `Showing Season ${shown.season} Citizen #${shown.id}` : ""}<//>
    <//>
  <//>`;
}
