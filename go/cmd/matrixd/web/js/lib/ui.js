// The control page's components (Preact + htm). A section is a Card of
// fields bound to its settings:
//
//   html`<${Card} onSubmit=${() => call("/api/moon", specFor("moon"))}>
//     <${Check} label="Southern hemisphere" checked=${s.south} onChange=${south => set({ south })} />
//     <${Buttons}><${Button} primary>Show moon phase<//><//>
//   <//>`
import { html } from "../../vendor/preact-htm.js";

const num = e => (e.target.value === "" ? "" : Number(e.target.value));

// Card is a section's box: a form when it has onSubmit (its primary Button
// submits it), otherwise a plain card.
export const Card = ({ onSubmit, children, class: cls = "", ...rest }) => onSubmit
  ? html`<form class=${"card " + cls} onSubmit=${e => { e.preventDefault(); onSubmit(e); }} ...${rest}>${children}</form>`
  : html`<section class=${"card " + cls} ...${rest}>${children}</section>`;

// Section is a titled card on a tab.
export const Section = ({ title, children }) => html`<h2>${title}</h2>${children}`;

export const Field = ({ label, title, children }) =>
  html`<label class="ui-field" title=${title}><span class="ui-label">${label}</span>${children}</label>`;

export const NumberField = ({ label, value, onInput, unit, min, max, step = 1, placeholder, title }) => html`
  <${Field} label=${label} title=${title}>
    <span class="ui-unit">
      <input type="number" value=${value} min=${min} max=${max} step=${step} placeholder=${placeholder}
        aria-label=${unit ? `${label} (${unit})` : label} onInput=${e => onInput(num(e))} />
      ${unit && html`<span>${unit}</span>`}
    </span>
  <//>`;

export const TextField = ({ label, value, onInput, placeholder, list, maxlength, children }) => html`
  <${Field} label=${label}>
    <input type="text" value=${value} placeholder=${placeholder} list=${list} maxlength=${maxlength}
      autocomplete="off" onInput=${e => onInput(e.target.value)} />
    ${children}
  <//>`;

// SelectField's options are [value, text] pairs, or { label, options } groups.
export const SelectField = ({ label, value, onChange, options, title }) => html`
  <${Field} label=${label} title=${title}>
    <select value=${String(value)} onChange=${e => onChange(e.target.value)}>
      ${options.map(o => Array.isArray(o)
        ? html`<option value=${o[0]}>${o[1]}</option>`
        : html`<optgroup label=${o.label}>${o.options.map(([v, t]) => html`<option value=${v}>${t}</option>`)}</optgroup>`)}
    </select>
  <//>`;

export const ColorField = ({ label, value, onInput }) =>
  html`<${Field} label=${label}><input type="color" value=${value} onInput=${e => onInput(e.target.value)} /><//>`;

export const RangeField = ({ label, value, onInput, onChange, min, max, step = 1, title }) => html`
  <${Field} label=${label} title=${title}>
    <input type="range" value=${value} min=${min} max=${max} step=${step}
      onInput=${onInput && (e => onInput(Number(e.target.value)))} onChange=${onChange && (e => onChange(Number(e.target.value)))} />
  <//>`;

export const Check = ({ label, checked, onChange, title }) => html`
  <label class="ui-check" title=${title}>
    <input type="checkbox" checked=${checked} onChange=${e => onChange(e.target.checked)} /><span>${label}</span>
  </label>`;

// Seconds is an inline "in [30] s" box, for beside a button.
export const Seconds = ({ value, onInput, prefix = "in", label = "Seconds" }) => html`
  <label class="ui-seconds">${prefix}
    <input type="number" min="1" max="600" step="1" value=${value} aria-label=${label} onInput=${e => onInput(num(e))} /> s
  </label>`;

// primary is the card's main action: it submits the card's form.
export const Button = ({ primary, small, onClick, disabled, title, children }) => html`
  <button type=${primary ? "submit" : "button"} class=${small ? "ui-small" : ""} onClick=${onClick}
    disabled=${disabled} title=${title}>${children}</button>`;

export const Row = ({ children }) => html`<div class="ui-row">${children}</div>`;
export const Checks = ({ children }) => html`<div class="ui-checks">${children}</div>`;
export const Buttons = ({ children }) => html`<div class="buttons">${children}</div>`;
export const Hint = ({ children }) => html`<p class="hint ui-hint">${children}</p>`;

// ListItem is a row in a list: a name, a detail, and buttons.
export const ListItem = ({ name, detail, children }) => html`
  <div class="ui-item"><span>${name} ${detail && html`<small>${detail}</small>`}</span>${children}</div>`;

// PanelImage shows a 64×32 picture with crisp, LED-sized pixels.
export const PanelImage = ({ src, alt }) =>
  html`<img class="ui-panel-image" src=${src} alt=${alt} loading="lazy" width="64" height="32" />`;

// PictureItem is a list row for a picture: [checkbox] [picture] title / details [actions].
export const PictureItem = ({ checkbox, image, title, href, details, children }) => html`
  <div class="ui-picture">
    ${checkbox}${image}
    <div class="ui-picture-text">
      ${href ? html`<a href=${href} target="_blank" rel="noopener">${title}</a>` : html`<span>${title}</span>`}
      ${details && html`<small>${details}</small>`}
    </div>
    <div class="ui-picture-actions">${children}</div>
  </div>`;
