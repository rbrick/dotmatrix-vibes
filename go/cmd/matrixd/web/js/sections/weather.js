// The Weather tab: the shared location, prayer times and the weather scene.
import { html, useState } from "../../vendor/preact-htm.js";
import { call } from "../lib/api.js";
import { specFor, useSettings } from "../lib/store.js";
import { Button, Buttons, Card, Check, Hint, NumberField, Row, Section, SelectField, TextField } from "../lib/ui.js";

// show sends mode's settings, or explains what's missing.
const show = (path, mode) => { try { call(path, specFor(mode)); } catch (err) { alert(err); } };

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

export function Location() {
  const [s, set] = useSettings("location");
  const [hint, setHint] = useState("");
  const locate = async () => {
    if (window.isSecureContext && navigator.geolocation) {
      const pos = await new Promise(ok => navigator.geolocation.getCurrentPosition(ok, () => ok(null), { timeout: 10000 }));
      if (pos) { set({ lat: pos.coords.latitude, long: pos.coords.longitude }); setHint(""); return; }
    }
    setHint("Finding your approximate location…");
    try {
      const [lat, long, city] = await locateByIP();
      set({ lat: Number(lat), long: Number(long) });
      setHint(`Approximate location from your IP address${city ? ` (near ${city})` : ""}. Check it, or type exact coordinates.`);
    } catch (err) {
      setHint("");
      alert("Couldn't get location: " + err.message + ". Enter the latitude and longitude yourself.");
    }
  };
  return html`<${Section} title="Location">
    <${Card}>
      <${Hint}>Shared by weather and prayer times. Saved in this browser; changing it won't change what's on the panel until you select a view.<//>
      <${Row}>
        <${NumberField} label="Latitude" step="any" min="-90" max="90" value=${s.lat} onInput=${lat => set({ lat })} />
        <${NumberField} label="Longitude" step="any" min="-180" max="180" value=${s.long} onInput=${long => set({ long })} />
      <//>
      <${Buttons}><${Button} onClick=${locate}>Use my location<//><//>
      ${hint && html`<${Hint}>${hint}<//>`}
    <//>
  <//>`;
}

const methods = [["ISNA", "ISNA (North America)"], ["MWL", "Muslim World League"], ["EGAS", "Egyptian General Authority"],
  ["Karachi", "Karachi"], ["UAE", "Dubai (UAE)"], ["Kuwait", "Kuwait"]];
const zones = ["UTC", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "Europe/London",
  "Europe/Paris", "Asia/Dubai", "Asia/Karachi", "Asia/Tokyo", "Australia/Sydney"];

export function Prayer() {
  const [s, set] = useSettings("prayer");
  return html`<${Section} title="Prayer times">
    <${Card} onSubmit=${() => show("/api/prayer", "prayer")}>
      <${Row}>
        <${SelectField} label="Method" value=${s.method} onChange=${method => set({ method })} options=${methods} />
        <${TextField} label="Timezone" value=${s.timezone} placeholder="Native (e.g. America/Chicago)" list="timezones"
          onInput=${timezone => set({ timezone: timezone.trim() })}>
          <datalist id="timezones">${zones.map(z => html`<option value=${z} />`)}</datalist>
        <//>
      <//>
      <${Check} label="24-hour clock" checked=${s.clock24} onChange=${clock24 => set({ clock24 })} />
      <${Hint}>Leave timezone blank to use the server's native timezone. Use an IANA name for another zone.<//>
      <${Buttons}><${Button} primary>Show prayer times<//><//>
    <//>
  <//>`;
}

export function Weather() {
  const [s, set] = useSettings("weather");
  return html`<${Section} title="Weather scene">
    <${Card} onSubmit=${() => show("/api/weather", "weather")}>
      <${Hint}>Live sky and calculated solar times for the shared location above; Open-Meteo supplies only weather.<//>
      <${SelectField} label="Update" value=${s.refresh} onChange=${v => set({ refresh: Number(v) })}
        options=${[["300", "Every 5 min"], ["600", "Every 10 min"], ["1800", "Every 30 min"]]} />
      <${Row}>
        <${SelectField} label="Debug: time of day" value=${s.preview} onChange=${preview => set({ preview })}
          options=${[["", "Live time"], ["sunrise", "Sunrise preview"], ["sunset", "Sunset preview"], ["night", "Night preview"]]} />
        <${SelectField} label="Debug: conditions" value=${s.weatherPreview} onChange=${weatherPreview => set({ weatherPreview })}
          options=${[["", "Live weather"], ["rain", "Rain preview"], ["storm", "Thunderstorm preview"]]} />
      <//>
      <${Hint}>Sunrise and sunset loop through twilight; Night runs from dusk through sunrise in 2½ minutes so you can watch the
        moon set as the sun comes up. Previews affect only the display; select Live time and Live weather to return to current conditions.<//>
      <${Buttons}><${Button} primary>Show weather<//><//>
    <//>
  <//>`;
}

