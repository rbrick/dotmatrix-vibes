// Solar system, Minecraft, Starfront, Neo Tokyo and the Moon.

// --- Moon and rotation ---
$("sf").addEventListener("submit", e => {
  e.preventDefault();
  call("/api/solarsystem", { speed: Number($("sspeed").value), label: $("slabel").checked });
});
$("mcf").addEventListener("submit", async e => {
  e.preventDefault();
  $("mcstatus").textContent = "Pinging…";
  showMC(await call("/api/minecraft", { address: $("mcaddr").value, icon: $("mcicon").value, refresh: Number($("mcrefresh").value) }));
});
function showMC(s) {
  const st = s && s.minecraftStatus;
  if (!s || s.mode !== "minecraft") { if (s) $("mcstatus").textContent = ""; return; }
  $("mcstatus").textContent = !st ? "Pinging…" :
    st.online ? `Online: ${st.players}/${st.max} players, ${Math.round(st.latencyMs)} ms, ${st.version}` +
      (st.motd ? ` — ${st.motd.replace(/\s+/g, " ").trim()}` : "") :
    `Offline: ${st.error}`;
}
$("sff").addEventListener("submit", async e => {
  e.preventDefault();
  $("sfstatus").textContent = "Checking…";
  showRoofs(await call("/api/starfront", { building: Number($("sfbuilding").value), refresh: Number($("sfrefresh").value) }));
});
function showRoofs(s) {
  const st = s && s.starfrontStatus;
  if (!s || s.mode !== "starfront") { if (s) $("sfstatus").textContent = ""; return; }
  if (!st) { $("sfstatus").textContent = "Checking…"; return; }
  const open = st.roofs.filter(r => r.is_open).map(r => r.device_number);
  $("sfstatus").textContent = (st.error ? `Can't reach Starfront (${st.error}); last reading: ` : "") +
    (open.length ? `Open: building ${open.join(", ")} (${open.length} of ${st.roofs.length})` : `All ${st.roofs.length} roofs closed`);
}
fetch("/api/starfront/roofs").then(r => r.ok ? r.json() : []).then(roofs => {
  const sel = $("sfbuilding"), want = sel.dataset.want;
  for (const r of roofs) sel.append(new Option(r.name, r.device_number));
  if (want) sel.value = want;
}).catch(() => {});
$("btf").addEventListener("submit", async e => {
  e.preventDefault();
  showNT(await call("/api/bytes", { refresh: Number($("btrefresh").value) }));
});
const citizenSpec = (random, dwell = 20) => ({
  season: Number($("ctseason").value) || (random ? 0 : 1), id: random ? 0 : Number($("ctid").value),
  zoom: $("ctzoom").checked, label: $("ctlabel").checked, dwell,
});
async function showCitizen(random) {
  if (!random && !(Number($("ctid").value) > 0)) { alert("Enter a Citizen number."); return; }
  $("ctstatus").textContent = "Loading… (a new Citizen takes a few seconds to render)";
  const s = await call("/api/citizen", citizenSpec(random));
  $("ctstatus").textContent = "";
  showNT(s);
}
$("ctf").addEventListener("submit", e => { e.preventDefault(); showCitizen(false); });
$("ctrandom").addEventListener("click", () => showCitizen(true));
function showNT(s) {
  if (!s) return;
  const p = s.bytesPrice;
  $("btstatus").textContent = s.mode !== "bytes" ? "" : !p ? "Checking…" :
    (p.usd ? `$${p.usd.toFixed(4)} · ${p.eth.toPrecision(3)} ETH · market cap $${Math.round(p.marketCap).toLocaleString()}` : "") +
    (p.error ? ` (can't reach the price API: ${p.error})` : "");
  galleryStatus(s);
  if (s.mode === "citizen" && s.citizenShown) $("ctstatus").textContent = `Showing Season ${s.citizenShown.season} Citizen #${s.citizenShown.id}`;
  else if (s.mode !== "citizen" && $("ctstatus").textContent.startsWith("Showing")) $("ctstatus").textContent = "";
}
$("mf").addEventListener("submit", e => {
  e.preventDefault();
  call("/api/moon", { south: $("msouth").checked });
});
$("aqf").addEventListener("submit", e => { e.preventDefault(); call("/api/aquarium", {}); });
$("auf").addEventListener("submit", e => {
  e.preventDefault();
  call("/api/aurora", { speed: Number($("auspeed").value) });
});
$("frf").addEventListener("submit", e => {
  e.preventDefault();
  call("/api/fractal", { set: $("frset").value, speed: Number($("frspeed").value) });
});
$("lat").addEventListener("change", () => { if ($("lat").value !== "") $("msouth").checked = Number($("lat").value) < 0; });
