// The Update tab: the version installed, the latest build, and Update now.
import { html, useEffect, useState } from "../../vendor/preact-htm.js";
import { Button, Buttons, Card, Hint, Section } from "../lib/ui.js";

const short = c => (c ? c.slice(0, 7) : "?");

export function Update({ active }) {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const check = async () => {
    try { const r = await (await fetch("/api/update")).json(); setS(r); return r; } catch { setS({ unreachable: true }); }
  };
  useEffect(() => { if (active) check(); }, [active]);
  const update = async () => {
    const before = await check();
    const r = await fetch("/api/update", { method: "POST" });
    if (!r.ok) { alert(await r.text()); return; }
    setBusy(true);
    // Wait for the updater to finish (and matrixd to restart, if it updated).
    for (let i = 0; i < 90; i++) {
      await new Promise(ok => setTimeout(ok, 2000));
      let now;
      try { now = await (await fetch("/api/update")).json(); } catch { continue; } // restarting
      if (now.updating) continue;
      if (before && now.installed !== before.installed) { location.reload(); return; }
      break;
    }
    setBusy(false);
    check();
  };
  const status = !s ? "Checking…" : s.unreachable ? "Can't reach the panel." : !s.available ? "This machine doesn't have the auto-updater." :
    busy || s.updating ? "Updating…" :
    s.error ? `Running ${short(s.installed)}. Couldn't check for a newer version (${s.error}).` :
    s.installed === s.latest ? `Up to date (${short(s.installed)}).` : `Running ${short(s.installed)}; version ${short(s.latest)} is available.`;
  return html`<${Section} title="Software update">
    <${Card}>
      <${Hint}>${status}<//>
      <${Buttons}><${Button} onClick=${update} disabled=${!s || !s.available || busy || s.updating}>Update now<//><//>
      <${Hint}>The panel checks for a new version every 15 minutes by itself. Update now checks straight away; with a new version,
        the panel restarts and comes back showing what it showed before. Right after a push, GitHub can take a minute to serve the new build.<//>
    <//>
  <//>`;
}
