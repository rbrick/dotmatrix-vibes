// Text, planets, Pokémon, location, prayer times and weather.

$("f").addEventListener("submit", e => {
  e.preventDefault();
  call("/api/text", {
    text: $("text").value, color: $("color").value, background: $("background").value,
    scroll: $("scroll").value, align: $("align").value, speed: Number($("speed").value),
  });
});
$("plf").addEventListener("submit", e => {
  e.preventDefault();
  call("/api/planet", { body: $("plbody").value, speed: Number($("plspeed").value), label: $("pllabel").checked });
});
$("pkf").addEventListener("submit", e => {
  e.preventDefault();
  call("/api/pokemon", { pokemon: $("pkname").value, shiny: $("pkshiny").checked, label: $("pklabel").checked });
});
$("pkrandom").addEventListener("click", () =>
  call("/api/pokemon", { pokemon: "random", shiny: $("pkshiny").checked, label: $("pklabel").checked }));
fetch("/api/pokemon/list").then(r => r.json()).then(list => {
  for (const p of list) $("pklist").append(new Option(`#${p.dex}`, p.name));
});
$("lf").addEventListener("submit", e => e.preventDefault());
function locationValues(notify = true) {
  if (!["lat", "long"].every(id => $(id).value !== "" && $(id).checkValidity())) {
    showTab("Weather"); $("lat").focus();
    if (notify) alert("Set a valid latitude and longitude under Location first.");
    return null;
  }
  return { lat: Number($("lat").value), long: Number($("long").value) };
}
$("pf").addEventListener("submit", e => {
  e.preventDefault();
  const loc = locationValues(); if (!loc) return;
  call("/api/prayer", {
    ...loc,
    method: $("method").value, clock24: $("clock24").checked,
    timezone: $("timezone").value.trim(),
  });
});
function setLocation(lat, long) {
  $("lat").value = lat; $("long").value = long;
  $("lat").dispatchEvent(new Event("change"));
  saveLocation();
}
function saveLocation() {
  if (["lat", "long"].every(id => $(id).value !== "" && $(id).checkValidity()))
    localStorage.setItem("matrix-location", JSON.stringify({ lat: Number($("lat").value), long: Number($("long").value) }));
}
for (const id of ["lat", "long"]) $(id).addEventListener("input", saveLocation);
let savedLocation;
try { savedLocation = JSON.parse(localStorage.getItem("matrix-location")); } catch {}
if (savedLocation && Number.isFinite(savedLocation.lat) && Number.isFinite(savedLocation.long)) setLocation(savedLocation.lat, savedLocation.long);
// Browsers only share precise location with HTTPS pages (or localhost), and
// this page is usually plain HTTP on the LAN. Otherwise look up the city from
// the public IP address, which is close enough for local weather/prayer times.
async function locateByIP() {
  for (const [url, get] of [
    ["https://get.geojs.io/v1/ip/geo.json", j => [j.latitude, j.longitude, j.city]],
    ["https://ipwho.is/", j => j.success && [j.latitude, j.longitude, j.city]],
  ]) {
    try {
      const r = await fetch(url);
      const loc = r.ok && get(await r.json());
      if (loc && loc[0] != null) return loc;
    } catch {}
  }
  throw new Error("couldn't look up a location from your IP address");
}
$("locate").addEventListener("click", async () => {
  if (window.isSecureContext && navigator.geolocation) {
    const pos = await new Promise(ok => navigator.geolocation.getCurrentPosition(ok, () => ok(null), { timeout: 10000 }));
    if (pos) { setLocation(pos.coords.latitude, pos.coords.longitude); $("lochint").textContent = ""; return; }
  }
  $("lochint").textContent = "Finding your approximate location…";
  try {
    const [lat, long, city] = await locateByIP();
    setLocation(lat, long);
    $("lochint").textContent = `Approximate location from your IP address${city ? ` (near ${city})` : ""}. Check it, or type exact coordinates.`;
  } catch (err) {
    $("lochint").textContent = "";
    alert("Couldn't get location: " + err.message + ". Enter the latitude and longitude yourself.");
  }
});
$("wf").addEventListener("submit", e => {
  e.preventDefault();
  const loc = locationValues(); if (!loc) return;
  call("/api/weather", { ...loc, refresh: Number($("wrefresh").value), preview: $("wpreview").value, weatherPreview: $("wconditions").value });
});
$("clear").addEventListener("click", () => call("/api/clear", {}));
$("paintit").addEventListener("click", () => call("/api/paint", { seconds: Number($("paintsecs").value) || 30 }));
