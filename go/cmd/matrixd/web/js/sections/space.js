// The Space and Fractals tabs: planets, the solar system, the Moon, the
// northern lights, the aquarium and fractals.
import { html } from "../../vendor/preact-htm.js";
import { call } from "../lib/api.js";
import { specFor, useSettings } from "../lib/store.js";
import { Button, Buttons, Card, Check, Hint, NumberField, Row, Section, SelectField } from "../lib/ui.js";

// A display's card: its fields, then a button that shows it.
const Display = ({ title, mode, button, children }) => html`<${Section} title=${title}>
  <${Card} onSubmit=${() => call(`/api/${mode}`, specFor(mode))}>${children}<${Buttons}><${Button} primary>${button}<//><//><//>
<//>`;

const bodies = [["tour", "Tour of the solar system"], ...["sun", "mercury", "venus", "earth", "moon", "mars", "jupiter", "saturn",
  "uranus", "neptune", "pluto"].map(b => [b, b[0].toUpperCase() + b.slice(1)])];

export function Planets() {
  const [s, set] = useSettings("planet");
  return html`<${Display} title="Planets" mode="planet" button="Show planet">
    <${Row}>
      <${SelectField} label="Show" value=${s.body} onChange=${body => set({ body })} options=${bodies} />
      <${NumberField} label="Spin speed" min="0.1" max="10" step="0.1" value=${s.speed} onInput=${speed => set({ speed })} />
    <//>
    <${Check} label="Show name" checked=${s.label} onChange=${label => set({ label })} />
  <//>`;
}

export function SolarSystem() {
  const [s, set] = useSettings("solarsystem");
  return html`<${Display} title="Solar system" mode="solarsystem" button="Show solar system">
    <${Hint}>Every planet where it is right now. Directions are exact; distances are squeezed to fit.<//>
    <${SelectField} label="Time" value=${s.speed} onChange=${v => set({ speed: Number(v) })} options=${[["0", "Now (live)"],
      ["1", "Time-lapse: 1 day/s"], ["7", "Time-lapse: 1 week/s"], ["30", "Time-lapse: 1 month/s"], ["365", "Time-lapse: 1 year/s"]]} />
    <${Check} label="Name each planet in turn" checked=${s.label} onChange=${label => set({ label })} />
  <//>`;
}

export function Moon() {
  const [s, set] = useSettings("moon");
  return html`<${Display} title="Moon phase" mode="moon" button="Show moon phase">
    <${Check} label="Southern hemisphere (waxing Moon lit on the left)" checked=${s.south} onChange=${south => set({ south })} />
  <//>`;
}

export function Aurora() {
  const [s, set] = useSettings("aurora");
  return html`<${Display} title="Northern lights" mode="aurora" button="Show northern lights">
    <${Hint}>Rippling curtains of red, green and blue aurora over dark mountains and pines, mirrored in a lake.<//>
    <${NumberField} label="Speed" min="0.1" max="10" step="0.1" value=${s.speed} onInput=${speed => set({ speed })} />
  <//>`;
}

export const Aquarium = () => html`<${Display} title="Aquarium" mode="aquarium" button="Show aquarium">
  <${Hint}>A live reef tank: two clownfish around their anemone, two blue tangs and a betta, over sand and rocks with swaying seaweed, bubbles and sunlight.<//>
<//>`;

export function Fractals() {
  const [s, set] = useSettings("fractal");
  return html`<${Display} title="Fractals" mode="fractal" button="Show fractals">
    <${Hint}>Dives into the Mandelbrot set and back out, and Julia sets that melt from one shape into the next, in cycling rainbow colours.<//>
    <${Row}>
      <${SelectField} label="Show" value=${s.set} onChange=${v => set({ set: v })} options=${[["both", "Both, taking turns"],
        ["mandelbrot", "Mandelbrot zooms"], ["julia", "Julia morphs"], ["burning_ship", "Burning Ship zooms"]]} />
      <${NumberField} label="Speed" min="0.1" max="10" step="0.1" value=${s.speed} onInput=${speed => set({ speed })} />
    <//>
  <//>`;
}
