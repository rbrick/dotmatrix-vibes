// The Servers tab: a Minecraft server's status and Starfront's roofs.
import { html, useState } from "../../vendor/preact-htm.js";
import { call, usePanel, useJSON } from "../lib/api.js";
import { specFor, useSettings } from "../lib/store.js";
import { Button, Buttons, Card, Hint, Row, Section, SelectField, TextField } from "../lib/ui.js";

const show = (path, mode) => { try { return call(path, specFor(mode)); } catch (err) { alert(err); } };

function mcStatus(s) {
  if (!s || s.mode !== "minecraft") return "";
  const st = s.minecraftStatus;
  return !st ? "Pinging…" : st.online
    ? `Online: ${st.players}/${st.max} players, ${Math.round(st.latencyMs)} ms, ${st.version}` + (st.motd ? ` — ${st.motd.replace(/\s+/g, " ").trim()}` : "")
    : `Offline: ${st.error}`;
}

export function Minecraft() {
  const [s, set] = useSettings("minecraft");
  const panel = usePanel();
  return html`<${Section} title="Minecraft server">
    <${Card} onSubmit=${() => show("/api/minecraft", "minecraft")}>
      <${TextField} label="Address" value=${s.address} placeholder="mc.hypixel.net or host:25565" onInput=${address => set({ address })} />
      <${Row}>
        <${SelectField} label="Picture" value=${s.icon} onChange=${icon => set({ icon })} options=${[["grass", "Grass block"], ["server", "Server's icon"]]} />
        <${SelectField} label="Update" value=${s.refresh} onChange=${v => set({ refresh: Number(v) })}
          options=${[["2", "Every 2 s"], ["5", "Every 5 s"], ["10", "Every 10 s"], ["30", "Every 30 s"]]} />
      <//>
      <${Buttons}><${Button} primary>Show server<//><//>
      <${Hint}>${mcStatus(panel)}<//>
    <//>
  <//>`;
}

function roofStatus(s) {
  if (!s || s.mode !== "starfront") return "";
  const st = s.starfrontStatus;
  if (!st) return "Checking…";
  const open = st.roofs.filter(r => r.is_open).map(r => r.device_number);
  return (st.error ? `Can't reach Starfront (${st.error}); last reading: ` : "") +
    (open.length ? `Open: building ${open.join(", ")} (${open.length} of ${st.roofs.length})` : `All ${st.roofs.length} roofs closed`);
}

export function Starfront() {
  const [s, set] = useSettings("starfront");
  const panel = usePanel();
  const roofs = useJSON("/api/starfront/roofs", []);
  return html`<${Section} title="Starfront roofs">
    <${Card} onSubmit=${() => show("/api/starfront", "starfront")}>
      <${Row}>
        <${SelectField} label="Building" value=${s.building} onChange=${v => set({ building: Number(v) })}
          options=${[["0", "All (majority)"], ...roofs.map(r => [String(r.device_number), r.name])]} />
        <${SelectField} label="Update" value=${s.refresh} onChange=${v => set({ refresh: Number(v) })}
          options=${[["5", "Every 5 s"], ["15", "Every 15 s"], ["30", "Every 30 s"], ["60", "Every minute"]]} />
      <//>
      <${Buttons}><${Button} primary>Show roof status<//><//>
      <${Hint}>${roofStatus(panel)}<//>
    <//>
  <//>`;
}
