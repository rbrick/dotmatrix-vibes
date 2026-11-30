// The Display tab: text, brightness and saved scenes.
import { html, useEffect, useRef, useState } from "../../vendor/preact-htm.js";
import { call, send, usePanel, useJSON } from "../lib/api.js";
import { loadSpec, specFor, useSettings } from "../lib/store.js";
import { Button, Buttons, Card, ColorField, Field, Hint, ListItem, NumberField, RangeField, Row, Seconds, Section, SelectField } from "../lib/ui.js";

export function Text() {
  const [s, set] = useSettings("text");
  const panel = usePanel();
  const box = useRef();
  const emoji = useJSON("/api/emoji", []), balls = useJSON("/api/pokemon/balls", []);
  const insert = str => {
    const t = box.current, at = t.selectionStart;
    t.setRangeText(str, at, t.selectionEnd, "end");
    set({ text: t.value });
    t.focus();
  };
  return html`<${Section} title="Text">
    <${Card} onSubmit=${() => call("/api/text", specFor("text"))}>
      <${Field} label="Text (up to 4 lines)">
        <textarea ref=${box} maxlength="500" value=${s.text} onInput=${e => set({ text: e.target.value })}></textarea>
      <//>
      <div class="pickers" aria-label="Insert emoji">
        ${emoji.map(e => html`<button type="button" class="emoji" title=${`:${e.name}:`} onClick=${() => insert(e.char)}>${e.char}</button>`)}
      </div>
      <div class="pickers" aria-label="Insert a Poké Ball">
        ${balls.map(b => html`<button type="button" class="ball" title=${`${b.name} :${b.shortcode}:`} onClick=${() => insert(`:${b.shortcode}:`)}>
          <img src=${`/api/pokemon/balls/${b.shortcode}.png`} alt=${b.name} loading="lazy" /></button>`)}
      </div>
      <${Hint}>Pokémon work too: <code>:pikachu:</code>, <code>:shiny-gyarados:</code>. Colour part of the text with
        <code>:pink:</code>, <code>:#00ff80:</code> or <code>:default:</code>.<//>
      <${Row}>
        <${ColorField} label="Colour" value=${s.color} onInput=${color => set({ color })} />
        <${ColorField} label="Background" value=${s.background} onInput=${background => set({ background })} />
      <//>
      <${Row}>
        <${SelectField} label="Scroll" value=${s.scroll} onChange=${scroll => set({ scroll })} options=${["auto", "always", "never"].map(v => [v, v])} />
        <${SelectField} label="Align" value=${s.align} onChange=${align => set({ align })} options=${["center", "left", "right"].map(v => [v, v])} />
        <${NumberField} label="Speed" unit="px/s" min="1" max="200" value=${s.speed} onInput=${speed => set({ speed })} />
      <//>
      <${Brightness} initial=${panel && panel.brightness} />
      <${Buttons}>
        <${Button} primary>Show<//>
        <${Button} onClick=${() => call("/api/clear", {})}>Clear<//>
      <//>
    <//>
  <//>`;
}

// Brightness starts at the panel's and changes it when let go.
function Brightness({ initial }) {
  const [v, setV] = useState(null);
  return html`<${RangeField} label="Brightness" min="0" max="255" value=${v ?? initial ?? 0}
    onInput=${setV} onChange=${b => call("/api/brightness", { brightness: b })} />`;
}

const modeNames = { text: "text", weather: "weather", prayer: "prayer times", planet: "planet", pokemon: "Pokémon", moon: "moon phase",
  solarsystem: "solar system", minecraft: "Minecraft", starfront: "Starfront", bytes: "$BYTES", citizen: "Citizen",
  fractal: "fractals", aurora: "northern lights", aquarium: "aquarium", gallery: "art gallery", rotation: "rotation", image: "image", painting: "painting" };

export function Scenes() {
  const [list, setList] = useState(null);
  const [name, setName] = useState("");
  const [paint, setPaint] = useSettings("paint");
  useEffect(() => { fetch("/api/scenes").then(r => r.json()).then(setList); }, []);
  const save = async () => {
    if (!name.trim()) { alert("Give the scene a name."); return; }
    const l = await send("/api/scenes", { name: name.trim() });
    if (l) { setList(l); setName(""); }
  };
  const remove = async sc => {
    if (!confirm(`Delete “${sc.name}”?`)) return;
    const l = await send(`/api/scenes/${encodeURIComponent(sc.name)}`, undefined, "DELETE");
    if (l) setList(l);
  };
  return html`<${Section} title="Saved scenes">
    <${Card} onSubmit=${save}>
      <div class="ui-list">
        ${list && !list.length && html`<${Hint}>No saved scenes yet.<//>`}
        ${(list || []).map(sc => html`<${ListItem} name=${sc.name}
            detail=${sc.mode === "text" ? `“${sc.text.text.replace(/\s+/g, " ")}”` : modeNames[sc.mode] || sc.mode}>
          <${Button} small onClick=${async () => loadSpec(await call(`/api/scenes/${encodeURIComponent(sc.name)}/show`, {}))}>Show<//>
          <${Button} small onClick=${() => remove(sc)}>Delete<//>
        <//>`)}
      </div>
      <${Buttons}>
        <input type="text" class="grow" maxlength="40" placeholder="Name" aria-label="Scene name" autocomplete="off"
          value=${name} onInput=${e => setName(e.target.value)} />
        <${Button} primary>Save what's showing<//>
        <${Button} title="Repaint what the panel shows, from a toned ground and big brushstrokes down to fine detail"
          onClick=${() => call("/api/paint", { seconds: paint.seconds || 30 })}>🖌 Watch it painted<//>
        <${Seconds} value=${paint.seconds} onInput=${seconds => setPaint({ seconds })} label="Painting time in seconds" />
      <//>
      <${Hint}>Saves whatever is on the panel now (text, a planet, a rotation…) to show again later. Saving with an existing
        name replaces it. <b>Watch it painted</b> repaints what's showing, brushstroke by brushstroke; save that to replay it later.<//>
    <//>
  <//>`;
}
