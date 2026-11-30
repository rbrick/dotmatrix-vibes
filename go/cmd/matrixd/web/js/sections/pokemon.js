// The Pokémon tab.
import { html } from "../../vendor/preact-htm.js";
import { call, useJSON } from "../lib/api.js";
import { specFor, useSettings } from "../lib/store.js";
import { Button, Buttons, Card, Check, Checks, Section, TextField } from "../lib/ui.js";

export function Pokemon() {
  const [s, set] = useSettings("pokemon");
  const list = useJSON("/api/pokemon/list", []);
  return html`<${Section} title="Pokémon">
    <${Card} onSubmit=${() => call("/api/pokemon", { ...specFor("pokemon"), pokemon: s.pokemon || "random" })}>
      <${TextField} label="Name or number" value=${s.pokemon} placeholder="pikachu or 25" list="pklist" onInput=${pokemon => set({ pokemon })}>
        <datalist id="pklist">${list.map(p => html`<option value=${p.name}>#${p.dex}</option>`)}</datalist>
      <//>
      <${Checks}>
        <${Check} label="Shiny ✨" checked=${s.shiny} onChange=${shiny => set({ shiny })} />
        <${Check} label="Show name" checked=${s.label} onChange=${label => set({ label })} />
      <//>
      <${Buttons}>
        <${Button} primary>Show Pokémon<//>
        <${Button} onClick=${() => call("/api/pokemon", { pokemon: "random", shiny: s.shiny, label: s.label })}>Random (new one every 10s)<//>
      <//>
    <//>
  <//>`;
}
