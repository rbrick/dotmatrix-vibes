// The Controllers tab: pair and connect Bluetooth game controllers.
import { html, useRef, useState } from "../../vendor/preact-htm.js";
import { send, useInterval } from "../lib/api.js";
import { Button, Buttons, Card, Hint, ListItem, Section } from "../lib/ui.js";

export function Controllers() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const busy = useRef(false);
  const load = async () => {
    if (busy.current) return;
    try {
      const r = await fetch("/api/bluetooth/controllers");
      if (!r.ok) throw new Error(await r.text());
      setData(await r.json()); setError("");
    } catch (e) { setError(`Bluetooth unavailable: ${e.message}`); }
  };
  useInterval(load, 2000);
  const connect = async d => {
    busy.current = true;
    await send(d.paired ? "/api/bluetooth/connect" : "/api/bluetooth/pair", { address: d.address });
    busy.current = false;
    load();
  };
  const scan = async () => { await send("/api/bluetooth/scan"); load(); };
  return html`<${Section} title="Bluetooth controllers">
    <${Card}>
      <${Hint}>Put a Switch or Xbox controller in pairing mode, then scan and select it below. Previously paired controllers reconnect automatically.<//>
      <${Buttons}><${Button} onClick=${scan}>${data && data.scanning ? "Scanning…" : "Scan for controllers"}<//><//>
      <div class="ui-list">
        ${error ? html`<${Hint}>${error}<//>` : !data ? html`<${Hint}>Checking Bluetooth…<//>` :
          !data.devices.length ? html`<${Hint}>${data.scanning ? "Looking for controllers in pairing mode…" : "No controllers found yet."}<//>` :
          data.devices.map(d => html`<${ListItem} name=${d.name} detail=${d.connected ? "Connected" : d.paired ? "Paired" : "Ready to pair"}>
            <${Button} small disabled=${d.connected} onClick=${() => connect(d)}>${d.connected ? "Connected" : d.paired ? "Connect" : "Pair"}<//>
          <//>`)}
      </div>
    <//>
  <//>`;
}
