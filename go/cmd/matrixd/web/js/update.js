// Software update.

// --- Software update ---
(() => {
  const short = c => c ? c.slice(0, 7) : "?";
  async function check() {
    let s;
    try { s = await (await fetch("/api/update")).json(); } catch { $("updstatus").textContent = "Can't reach the panel."; return; }
    if (!s.available) { $("updstatus").textContent = "This machine doesn't have the auto-updater."; $("updnow").disabled = true; return; }
    $("updnow").disabled = s.updating;
    $("updstatus").textContent = s.updating ? "Updating…" :
      s.error ? `Running ${short(s.installed)}. Couldn't check for a newer version (${s.error}).` :
      s.installed === s.latest ? `Up to date (${short(s.installed)}).` :
      `Running ${short(s.installed)}; version ${short(s.latest)} is available.`;
    return s;
  }
  $("updnow").addEventListener("click", async () => {
    const before = await check();
    const r = await fetch("/api/update", { method: "POST" });
    if (!r.ok) { alert(await r.text()); return; }
    $("updnow").disabled = true; $("updstatus").textContent = "Updating…";
    // Wait for the updater to finish (and matrixd to restart, if it updated).
    for (let i = 0; i < 90; i++) {
      await new Promise(ok => setTimeout(ok, 2000));
      let s;
      try { s = await (await fetch("/api/update")).json(); } catch { continue; } // restarting
      if (s.updating) continue;
      if (before && s.installed !== before.installed) { location.reload(); return; }
      await check();
      return;
    }
    check();
  });
  document.addEventListener("tabchange", e => { if (e.detail === "Update") check(); });
  if (!$("upd").closest(".tab-panel").hidden) check();
})();
