// Talking to matrixd, and the panel's latest state for components to show.
import { useEffect, useState } from "../../vendor/preact-htm.js";

let panel = null;
const watchers = new Set();

// setPanel records the panel's state (any reply that describes it) and
// re-renders the components that show it.
export function setPanel(s) {
  if (s) { panel = s; for (const w of watchers) w(s); }
  return s;
}

// usePanel is the panel's latest state: what it shows, and its status.
export function usePanel() {
  const [s, set] = useState(panel);
  useEffect(() => { watchers.add(set); return () => watchers.delete(set); }, []);
  return s;
}

const json = body => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

// call sends a request that changes what the panel shows (GET without a
// body). It returns the panel's new state, or undefined after showing the
// error.
export async function call(path, body) {
  const r = await fetch(path, body === undefined ? {} : json(body));
  if (!r.ok) { alert(await r.text()); return; }
  return setPanel(await r.json());
}

// send POSTs JSON (or nothing) and returns the reply's JSON, or undefined
// after showing the error.
export async function send(path, body, method = "POST") {
  const r = await fetch(path, body === undefined ? { method } : { ...json(body), method });
  if (!r.ok) { alert(await r.text()); return; }
  return r.json();
}

// useJSON fetches path once (or whenever it changes) and returns the reply, or
// fallback until it arrives or if it fails.
export function useJSON(path, fallback) {
  const [data, set] = useState(fallback);
  useEffect(() => {
    let live = true;
    fetch(path).then(r => r.ok ? r.json() : fallback).then(d => live && set(d)).catch(() => {});
    return () => { live = false; };
  }, [path]);
  return data;
}

// useInterval runs fn now and every ms while the component is shown.
export function useInterval(fn, ms) {
  useEffect(() => {
    fn();
    const t = setInterval(fn, ms);
    return () => clearInterval(t);
  }, [ms]);
}
