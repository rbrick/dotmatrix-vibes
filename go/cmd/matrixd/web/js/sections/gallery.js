// Art gallery: a slideshow of famous landscapes painted brushstroke by
// brushstroke, or any one of them shown still.
import { html, useState } from "../../vendor/preact-htm.js";
import { call, usePanel, useJSON } from "../lib/api.js";
import { specFor, useSettings } from "../lib/store.js";
import { Button, Buttons, Card, Check, Checks, Hint, NumberField, PanelImage, PictureItem, Row, Section, SelectField } from "../lib/ui.js";

const matches = (p, f) => (p.artist + " " + p.movement).toLowerCase().includes(f.toLowerCase());
const commons = file => "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(file.replaceAll(" ", "_"));

export function Gallery() {
  const [s, set] = useSettings("gallery");
  const list = useJSON("/api/gallery", []);
  const panel = usePanel();
  const [status, setStatus] = useState("");
  const [filter, setFilter] = useState("");

  // s.paintings is the chosen titles; undefined means all (so paintings added later are included).
  const chosen = p => !s.paintings || s.paintings.some(t => t.toLowerCase() === p.title.toLowerCase());
  const choose = titles => set({ paintings: titles && titles.length === list.length ? undefined : titles });
  const toggle = (p, on) => {
    const cur = list.filter(chosen).map(q => q.title);
    choose(on ? [...cur, p.title] : cur.filter(t => t !== p.title));
    setFilter("custom");
  };
  const pick = f => {
    setFilter(f);
    if (f !== "custom") choose(f ? list.filter(p => matches(p, f)).map(p => p.title) : undefined);
  };
  const n = list.filter(chosen).length;

  const count = f => list.filter(p => matches(p, f)).length;
  const options = [["", `All landscapes (${list.length})`], ["custom", "Your choice"],
    { label: "Movement", options: [...new Set(list.map(p => p.movement))].map(m =>
      // "Impressionism" also matches Post-Impressionism: the filter is "contains".
      [m, `${m === "Impressionism" ? "Impressionism and Post-Impressionism" : m} (${count(m)})`]) },
    { label: "Artist", options: [...new Set(list.map(p => p.artist))].map(a => [a, `${a} (${count(a)})`]) }];

  const start = async () => {
    if (n === 0) { alert("Choose at least one painting."); return; }
    setStatus("Loading… (the first time, a painting takes a few seconds to download)");
    await call("/api/gallery", specFor("gallery"));
    setStatus("");
  };
  const showStill = async p => {
    setStatus(`Loading ${p.title}…`);
    const r = await call("/api/gallery/show", { painting: p.title });
    setStatus(r ? `Showing ${p.title}, ${p.artist}, ${p.year}` : "");
  };
  const painting = panel && panel.mode === "gallery" && panel.paintingShown;

  let artist;
  return html`<${Section} title="Art gallery">
    <${Card} onSubmit=${start}>
      <${Hint}>Famous landscapes, mostly Impressionist, from the Google Art Project (public-domain scans on Wikimedia Commons).
        Show gallery paints them one after another, brushstroke by brushstroke; Show puts one on the panel straight away.
        Each is downloaded the first time it's needed.<//>
      <${SelectField} label="Choose" value=${filter} onChange=${pick} options=${options} />
      <${Row}>
        <${NumberField} label="Painting time" unit="s" min="1" max="600" value=${s.paint} onInput=${paint => set({ paint })} />
        <${NumberField} label="Each painting for" unit="s" min="6" max="3600" value=${s.dwell} onInput=${dwell => set({ dwell })} />
      <//>
      <${Checks}>
        <${Check} label="Shuffle" checked=${s.shuffle} onChange=${shuffle => set({ shuffle })} />
        <${Check} label="Show title and artist" checked=${s.label} onChange=${label => set({ label })} />
      <//>
      <${Buttons}><${Button} primary>Show gallery<//><//>
      <${Hint}>${status || (painting && `Painting ${painting.title}, ${painting.artist}, ${painting.year}`)}<//>
      <details>
        <summary class="hint">Paintings: ${n === list.length ? "all" : n} of ${list.length} chosen</summary>
        <${Buttons}>
          <${Button} small onClick=${() => pick("")}>All<//>
          <${Button} small onClick=${() => { choose([]); setFilter("custom"); }}>None<//>
        <//>
        ${list.map((p, i) => html`
          ${p.artist !== artist && html`<p class="ui-group">${artist = p.artist}</p>`}
          <${PictureItem}
            checkbox=${html`<input type="checkbox" checked=${chosen(p)} aria-label=${`Include ${p.title}`} onChange=${e => toggle(p, e.target.checked)} />`}
            image=${html`<${PanelImage} src=${`/api/gallery/${i}/picture.png`} alt=${p.title} />`}
            title=${p.title} href=${commons(p.file)} details=${p.year}>
            <${Button} small title=${`Show ${p.title} on the panel now`} onClick=${() => showStill(p)}>Show<//>
          <//>`)}
      </details>
    <//>
  <//>`;
}
