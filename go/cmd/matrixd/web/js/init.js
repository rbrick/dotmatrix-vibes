// Start-up: fill the forms from what the panel shows.

// Fill the forms from what the panel shows.
function fillForms(s) {
  loadSpec(s);
  showMC(s); showRoofs(s); showNT(s);
  if (s.rotation) {
    for (const v of views) $(`rot-${v.mode}`).checked = false;
    for (const it of s.rotation.items) {
      loadSpec(it);
      $(`rot-${it.mode}`).checked = true;
      $(`rotsec-${it.mode}`).value = it.seconds;
    }
  }
}
call("/api/state").then(s => {
  if (!s) return;
  $("brightness").value = s.brightness || 0;
  fillForms(s);
  if (savedLocation && Number.isFinite(savedLocation.lat) && Number.isFinite(savedLocation.long)) setLocation(savedLocation.lat, savedLocation.long);
  if (!previousTab && s.mode === "weather") showTab("Weather");
});
setInterval(() => call("/api/state").then(s => { showMC(s); showRoofs(s); showNT(s); }), 2000);
