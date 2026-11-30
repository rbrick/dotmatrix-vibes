// Bluetooth controllers.

// --- Bluetooth controllers ---
let btBusy = false;
async function loadControllers() {
  if (btBusy) return;
  try {
    const r = await fetch("/api/bluetooth/controllers");
    if (!r.ok) throw new Error(await r.text());
    const data = await r.json(), box = $("btcontrollers");
    $("btscan").textContent = data.scanning ? "Scanning…" : "Scan for controllers";
    box.replaceChildren();
    if (!data.devices.length) {
      const p = document.createElement("p"); p.className = "hint";
      p.textContent = data.scanning ? "Looking for controllers in pairing mode…" : "No controllers found yet.";
      box.append(p); return;
    }
    for (const d of data.devices) {
      const row = document.createElement("div"); row.className = "scene";
      const label = document.createElement("span");
      label.textContent = `${d.name} `;
      const state = document.createElement("small");
      state.textContent = d.connected ? "Connected" : d.paired ? "Paired" : "Ready to pair";
      label.append(state);
      const button = document.createElement("button"); button.type = "button";
      button.textContent = d.connected ? "Connected" : d.paired ? "Connect" : "Pair";
      button.disabled = d.connected;
      button.addEventListener("click", async () => {
        btBusy = true; button.disabled = true; button.textContent = d.paired ? "Connecting…" : "Pairing…";
        const path = d.paired ? "/api/bluetooth/connect" : "/api/bluetooth/pair";
        const reply = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: d.address }) });
        btBusy = false;
        if (!reply.ok) alert(await reply.text());
        loadControllers();
      });
      row.append(label, button); box.append(row);
    }
  } catch (e) {
    $("btcontrollers").textContent = `Bluetooth unavailable: ${e.message}`;
  }
}
$("btscan").addEventListener("click", async () => {
  const r = await fetch("/api/bluetooth/scan", { method: "POST" });
  if (!r.ok) alert(await r.text());
  loadControllers();
});
loadControllers();
setInterval(loadControllers, 2000);
