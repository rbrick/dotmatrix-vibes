// Art gallery: a slideshow of famous landscapes, each painted brushstroke by
// brushstroke, or any one of them shown still. Built with js/components.js.

// What the form chooses, for /api/gallery and rotations.
let galleryList = [];   // the paintings, from GET /api/gallery
let galleryWant = null; // saved settings that arrived before the list did

// The chosen paintings' titles, or undefined when all are ticked, so paintings
// added later are shown too.
function galleryChoice() {
  const boxes = [...document.querySelectorAll("#galist input[type=checkbox]")];
  if (!boxes.length || boxes.every(b => b.checked)) return undefined;
  return boxes.filter(b => b.checked).map(b => b.value);
}
const gallerySpec = () => ({ paint: Number($("gapaint").value) || 30, dwell: Number($("gadwell").value) || 90,
  shuffle: $("gashuffle").checked, label: $("galabel").checked, paintings: galleryChoice() });

function galleryCount() {
  const boxes = [...document.querySelectorAll("#galist input[type=checkbox]")], n = boxes.filter(b => b.checked).length;
  $("gacount").textContent = `Paintings: ${n === boxes.length ? "all" : n} of ${boxes.length} chosen`;
}

// Tick the paintings with these titles, or (without titles) those whose
// artist or movement contains filter.
function galleryTick(titles, filter) {
  const f = (filter || "").toLowerCase();
  for (const b of document.querySelectorAll("#galist input[type=checkbox]"))
    b.checked = titles ? titles.some(t => t.toLowerCase() === b.value.toLowerCase()) : b.dataset.match.includes(f);
  $("gafilter").value = titles ? "custom" : (filter || "");
  galleryCount();
}

// Fill the form from saved gallery settings (called by loadSpec).
function galleryLoad(g) {
  $("gapaint").value = String(g.paint || 30); $("gadwell").value = String(g.dwell || 90);
  $("gashuffle").checked = g.shuffle; $("galabel").checked = g.label;
  if (galleryList.length) galleryTick(g.paintings, g.filter);
  else galleryWant = g;
}

// The status line under the buttons, from the panel's state (called by showNT).
function galleryStatus(s) {
  const st = $("gastatus");
  if (s.mode === "gallery" && s.paintingShown) st.textContent = `Painting ${s.paintingShown.title}, ${s.paintingShown.artist}, ${s.paintingShown.year}`;
  else if (st.textContent.startsWith("Painting ")) st.textContent = "";
}

(() => {
  const { h } = ui;
  const form = $("gaf");
  form.append(
    ui.hint("Famous landscapes, mostly Impressionist, from the Google Art Project (public-domain scans on Wikimedia Commons). " +
      "Show gallery paints them one after another, brushstroke by brushstroke; Show puts one on the panel straight away. " +
      "Each is downloaded the first time it's needed."),
    ui.select({ id: "gafilter", label: "Choose", options: [["", "All landscapes"], ["custom", "Your choice"]],
      onchange: () => { if ($("gafilter").value !== "custom") galleryTick(undefined, $("gafilter").value); } }),
    ui.row(
      ui.number({ id: "gapaint", label: "Painting time", unit: "s", min: 1, max: 600, value: 30 }),
      ui.number({ id: "gadwell", label: "Each painting for", unit: "s", min: 6, max: 3600, value: 90 })),
    ui.checks(
      ui.check({ id: "gashuffle", label: "Shuffle", checked: true }),
      ui.check({ id: "galabel", label: "Show title and artist", checked: true })),
    ui.buttons(ui.button("Show gallery", { primary: true })),
    ui.hint("", { id: "gastatus" }),
    h("details", { id: "gapick" },
      h("summary", { class: "hint", id: "gacount" }, "Paintings"),
      ui.buttons(
        ui.button("All", { small: true, onclick: () => galleryTick(undefined, "") }),
        ui.button("None", { small: true, onclick: () => galleryTick([], "") })),
      h("div", { id: "galist" })),
  );
  $("gafilter").querySelector('[value="custom"]').hidden = true;

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (galleryChoice()?.length === 0) { alert("Choose at least one painting."); return; }
    $("gastatus").textContent = "Loading… (the first time, a painting takes a few seconds to download)";
    await call("/api/gallery", gallerySpec());
  });

  async function showStill(p, button) {
    button.disabled = true;
    $("gastatus").textContent = `Loading ${p.title}…`;
    const s = await call("/api/gallery/show", { painting: p.title });
    button.disabled = false;
    $("gastatus").textContent = s ? `Showing ${p.title}, ${p.artist}, ${p.year}` : "";
  }

  fetch("/api/gallery").then(r => r.json()).then(list => {
    galleryList = list;
    // The Choose menu: each movement, then each artist, with how many paintings.
    const count = f => list.filter(p => (p.artist + " " + p.movement).toLowerCase().includes(f.toLowerCase())).length;
    const opt = (value, text) => h("option", { value }, `${text} (${count(value)})`);
    // "Impressionism" also matches Post-Impressionism (the filter is "contains").
    const movements = [...new Set(list.map(p => p.movement))]
      .map(m => opt(m, m === "Impressionism" ? "Impressionism and Post-Impressionism" : m));
    const artists = [...new Set(list.map(p => p.artist))].map(a => opt(a, a));
    $("gafilter").append(h("optgroup", { label: "Movement" }, movements), h("optgroup", { label: "Artist" }, artists));
    $("gafilter").options[0].textContent = `All landscapes (${list.length})`;

    // The paintings, grouped by artist: tick to include, Show to put one up now.
    let artist;
    list.forEach((p, i) => {
      if (p.artist !== artist) $("galist").append(h("p", { class: "ui-group" }, artist = p.artist));
      const box = h("input", { type: "checkbox", value: p.title, checked: true, "aria-label": `Include ${p.title}`,
        dataset: { match: (p.artist + " " + p.movement).toLowerCase() },
        onchange: () => { $("gafilter").value = "custom"; galleryCount(); } });
      const show = ui.button("Show", { small: true, title: `Show ${p.title} on the panel now` });
      show.addEventListener("click", () => showStill(p, show));
      $("galist").append(ui.pictureItem({
        checkbox: box,
        image: ui.panelImage(`/api/gallery/${i}/picture.png`, p.title),
        title: p.title,
        href: "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(p.file.replaceAll(" ", "_")),
        details: p.year,
        actions: [show],
      }));
    });
    if (galleryWant) { galleryTick(galleryWant.paintings, galleryWant.filter); galleryWant = null; }
    else galleryCount();
  });
})();
