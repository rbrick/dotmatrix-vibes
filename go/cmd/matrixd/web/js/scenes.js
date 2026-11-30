// Saved scenes.

// --- Saved scenes ---
const modeNames = { text: "text", weather: "weather", prayer: "prayer times", planet: "planet", pokemon: "Pokémon", moon: "moon phase",
  solarsystem: "solar system", minecraft: "Minecraft", starfront: "Starfront", bytes: "$BYTES", citizen: "Citizen",
  fractal: "fractals", aurora: "northern lights", aquarium: "aquarium", gallery: "art gallery", rotation: "rotation", image: "image", painting: "painting" };
function drawScenes(list) {
  if (!list) return;
  const box = $("scenes");
  box.replaceChildren();
  if (!list.length) { box.innerHTML = `<p class="hint" style="margin:0">No saved scenes yet.</p>`; return; }
  for (const sc of list) {
    const row = document.createElement("div");
    row.className = "scene";
    const name = document.createElement("span");
    name.textContent = sc.name + " ";
    const kind = document.createElement("small");
    kind.textContent = sc.mode === "text" ? `“${sc.text.text.replace(/\s+/g, " ")}”` : modeNames[sc.mode] || sc.mode;
    name.append(kind);
    const show = document.createElement("button");
    show.type = "button"; show.textContent = "Show";
    show.addEventListener("click", async () => {
      const s = await call(`/api/scenes/${encodeURIComponent(sc.name)}/show`, {});
      if (s) fillForms(s);
    });
    const del = document.createElement("button");
    del.type = "button"; del.textContent = "Delete";
    del.addEventListener("click", async () => {
      if (!confirm(`Delete “${sc.name}”?`)) return;
      const r = await fetch(`/api/scenes/${encodeURIComponent(sc.name)}`, { method: "DELETE" });
      if (r.ok) drawScenes(await r.json()); else alert(await r.text());
    });
    row.append(name, show, del);
    box.append(row);
  }
}
$("scf").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("scname").value.trim();
  if (!name) { alert("Give the scene a name."); return; }
  const r = await fetch("/api/scenes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
  if (!r.ok) { alert(await r.text()); return; }
  $("scname").value = "";
  drawScenes(await r.json());
});
fetch("/api/scenes").then(r => r.json()).then(drawScenes);
