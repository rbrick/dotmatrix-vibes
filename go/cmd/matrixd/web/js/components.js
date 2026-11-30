// A small library of components for the control page. Each function returns
// a DOM element, styled by the .ui-* rules in style.css, so a section is built
// from a few calls instead of hand-written markup. No build step: it's a plain
// script that defines `ui`.
//
//   form.append(
//     ui.hint("What this does."),
//     ui.row(ui.number({ id: "secs", label: "Painting time", unit: "s", min: 1, value: 30 })),
//     ui.checks(ui.check({ id: "loop", label: "Loop", checked: true })),
//     ui.buttons(ui.button("Show", { primary: true })),
//   );
const ui = (() => {
  // h makes an element: props are attributes, properties ("checked", "value"),
  // "class", "style" (an object), "dataset" (an object) or on* listeners;
  // children are elements or strings, and null/false are skipped.
  function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style") Object.assign(el.style, v);
      else if (k === "dataset") Object.assign(el.dataset, v);
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k in el && typeof el[k] !== "function" && !k.includes("-")) el[k] = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c);
    return el;
  }

  // A labelled control: the label above, the control below.
  const field = (label, control) => h("label", { class: "ui-field" }, h("span", { class: "ui-label" }, label), control);

  // A number box, with its unit (such as "s") kept on the same line.
  const number = ({ id, label, unit, min, max, step = 1, value, onchange }) => field(label,
    h("span", { class: "ui-unit" },
      h("input", { type: "number", id, min, max, step, value, onchange, "aria-label": unit ? `${label} (${unit})` : label }),
      unit && h("span", {}, unit)));

  // A menu. options are [value, text] pairs, or { label, options } groups.
  const option = ([value, text]) => h("option", { value }, text);
  const select = ({ id, label, options = [], onchange }) => field(label,
    h("select", { id, onchange }, options.map(o => Array.isArray(o) ? option(o) : h("optgroup", { label: o.label }, o.options.map(option)))));

  const check = ({ id, label, checked = false, onchange }) =>
    h("label", { class: "ui-check" }, h("input", { type: "checkbox", id, checked, onchange }), h("span", {}, label));

  // primary is the section's main action (the form's submit button).
  const button = (label, { primary = false, onclick, id, small = false, title } = {}) =>
    h("button", { type: primary ? "submit" : "button", id, onclick, title, class: small ? "ui-small" : undefined }, label);

  // Layout: a responsive row of fields, a wrapping line of checkboxes or buttons.
  const row = (...children) => h("div", { class: "ui-row" }, children);
  const checks = (...children) => h("div", { class: "ui-checks" }, children);
  const buttons = (...children) => h("div", { class: "buttons" }, children);
  const hint = (text, props = {}) => h("p", { class: "hint ui-hint", ...props }, text);

  // A picture as the panel shows it: LED-sized pixels, scaled up crisply.
  const panelImage = (src, alt) => h("img", { class: "ui-panel-image", src, alt, loading: "lazy", width: 64, height: 32 });

  // A list item for a picture: [checkbox] [picture] title / details [actions].
  const pictureItem = ({ image, title, href, details, checkbox, actions = [] }) =>
    h("div", { class: "ui-picture" },
      checkbox,
      image,
      h("div", { class: "ui-picture-text" },
        href ? h("a", { href, target: "_blank", rel: "noopener" }, title) : h("span", {}, title),
        details && h("small", {}, details)),
      h("div", { class: "ui-picture-actions" }, actions));

  return { h, field, number, select, check, button, row, checks, buttons, hint, panelImage, pictureItem };
})();
