// Rotation, and filling forms from a saved view.

// Each view builds its settings from the form above at the time it's started.
const views = [
  { mode: "weather", label: "Weather scene", seconds: 60, on: false, spec: () => {
      const loc = locationValues(false); if (!loc) throw "Set a valid location first.";
      return { ...loc, refresh: Number($("wrefresh").value), preview: $("wpreview").value, weatherPreview: $("wconditions").value };
    } },
  { mode: "prayer", label: "Prayer times", seconds: 180, on: true, spec: () => {
      const loc = locationValues(false); if (!loc) throw "Set a valid location first.";
      return { ...loc, method: $("method").value, clock24: $("clock24").checked, timezone: $("timezone").value.trim() };
    } },
  // The tour moves on one planet per turn when its dwell matches the view's time.
  { mode: "planet", label: "Planet", seconds: 20, on: true, spec: secs =>
      ({ body: $("plbody").value, speed: Number($("plspeed").value), label: $("pllabel").checked, dwell: secs }) },
  { mode: "moon", label: "Moon phase", seconds: 20, on: true, spec: () => ({ south: $("msouth").checked }) },
  { mode: "minecraft", label: "Minecraft server", seconds: 20, on: false, spec: () => {
      if (!$("mcaddr").value.trim()) throw "Enter a server address under Minecraft server first.";
      return { address: $("mcaddr").value, icon: $("mcicon").value, refresh: Number($("mcrefresh").value) };
    } },
  { mode: "starfront", label: "Starfront roofs", seconds: 20, on: false, spec: () =>
      ({ building: Number($("sfbuilding").value), refresh: Number($("sfrefresh").value) }) },
  { mode: "bytes", label: "$BYTES price", seconds: 15, on: false, spec: () => ({ refresh: Number($("btrefresh").value) }) },
  { mode: "citizen", label: "Neo Tokyo Citizen (random if no number)", seconds: 20, on: false, spec: secs =>
      citizenSpec(!(Number($("ctid").value) > 0), secs) },
  { mode: "solarsystem", label: "Solar system", seconds: 30, on: false, spec: () =>
      ({ speed: Number($("sspeed").value), label: $("slabel").checked }) },
  { mode: "aquarium", label: "Aquarium", seconds: 60, on: false, spec: () => ({}) },
  { mode: "gallery", label: "Art gallery (one painting a turn)", seconds: 90, on: false, spec: secs =>
      ({ ...gallerySpec(), dwell: Math.max(secs, (Number($("gapaint").value) || 30) + 5) }) },
  { mode: "aurora", label: "Northern lights", seconds: 60, on: false, spec: () => ({ speed: Number($("auspeed").value) }) },
  { mode: "fractal", label: "Fractals", seconds: 60, on: false, spec: () =>
      ({ set: $("frset").value, speed: Number($("frspeed").value) }) },
  { mode: "pokemon", label: "Pokémon (random if no name)", seconds: 20, on: false, spec: secs =>
      ({ pokemon: $("pkname").value || "random", shiny: $("pkshiny").checked, label: $("pklabel").checked, dwell: secs }) },
  { mode: "text", label: "Text", seconds: 20, on: false, spec: () => ({
      text: $("text").value, color: $("color").value, background: $("background").value,
      scroll: $("scroll").value, align: $("align").value, speed: Number($("speed").value) }) },
];
for (const v of views) {
  const row = document.createElement("div");
  row.className = "rot";
  row.innerHTML = `<label class="check"><input type="checkbox" id="rot-${v.mode}"> ${v.label}</label>
    <label class="secs"><input type="number" id="rotsec-${v.mode}" min="1" max="86400" step="1" aria-label="${v.label} seconds"> s</label>`;
  $("rotitems").append(row);
  $(`rot-${v.mode}`).checked = v.on;
  $(`rotsec-${v.mode}`).value = v.seconds;
}
$("rf").addEventListener("submit", e => {
  e.preventDefault();
  const items = [];
  try {
    for (const v of views) {
      if (!$(`rot-${v.mode}`).checked) continue;
      const seconds = Number($(`rotsec-${v.mode}`).value);
      items.push({ mode: v.mode, seconds, [v.mode]: v.spec(seconds) });
    }
  } catch (err) { alert(err); return; }
  if (!items.length) { alert("Tick at least one view."); return; }
  call("/api/rotation", { items });
});

// Fill the forms from a saved view (on its own or as part of a rotation).
function loadSpec(s) {
  if (s.text) for (const k of ["text", "color", "background", "scroll", "align", "speed"]) $(k).value = s.text[k];
  if (s.pokemon) {
    if (s.pokemon.pokemon !== "random") $("pkname").value = s.pokemon.pokemon;
    $("pkshiny").checked = s.pokemon.shiny; $("pklabel").checked = s.pokemon.label;
  }
  if (s.planet) {
    $("plbody").value = s.planet.body; $("plspeed").value = s.planet.speed; $("pllabel").checked = s.planet.label;
  }
  if (s.prayer) {
    setLocation(s.prayer.lat, s.prayer.long);
    $("method").value = s.prayer.method;
    $("clock24").checked = s.prayer.clock24;
    $("timezone").value = s.prayer.timezone || "";
  }
  if (s.moon) $("msouth").checked = s.moon.south;
  if (s.weather) {
    setLocation(s.weather.lat, s.weather.long);
    $("wrefresh").value = String(s.weather.refresh || 600);
    $("wpreview").value = s.weather.preview || "";
    $("wconditions").value = s.weather.weatherPreview || "";
  }
  if (s.minecraft) {
    $("mcaddr").value = s.minecraft.address; $("mcicon").value = s.minecraft.icon || "grass";
    $("mcrefresh").value = String(s.minecraft.refresh || 5);
  }
  if (s.starfront) {
    const b = String(s.starfront.building || 0);
    $("sfbuilding").dataset.want = b; $("sfbuilding").value = b;
    $("sfrefresh").value = String(s.starfront.refresh || 15);
  }
  if (s.bytes) $("btrefresh").value = String(s.bytes.refresh || 30);
  if (s.citizen) {
    $("ctid").value = s.citizen.id || ""; $("ctseason").value = String(s.citizen.season || 0);
    $("ctzoom").checked = s.citizen.zoom; $("ctlabel").checked = s.citizen.label;
  }
  if (s.gallery) galleryLoad(s.gallery);
  if (s.aurora) $("auspeed").value = String(s.aurora.speed || 1);
  if (s.fractal) { $("frset").value = s.fractal.set || "both"; $("frspeed").value = String(s.fractal.speed || 1); }
  if (s.solarsystem) { $("sspeed").value = String(s.solarsystem.speed || 0); $("slabel").checked = s.solarsystem.label; }
}
