// One WebSocket to matrixd (GET /api/live, see live.go): the panel's state
// and frames as they change, and paint strokes shared with the other pages
// open on the panel. It reconnects by itself, and closes while the page is
// hidden.
import { setPanel } from "./api.js";

const FRAME = 1, PAINT = 2, CANVAS = 3;
const handlers = { frame: new Set(), paint: new Set(), canvas: new Set(), connect4: new Set(), open: new Set(), close: new Set() };
let ws = null, retry = null;

function connect() {
  if (ws || document.hidden) return;
  ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/live`);
  ws.binaryType = "arraybuffer";
  ws.onopen = () => handlers.open.forEach(f => f());
  ws.onmessage = e => {
    if (typeof e.data === "string") {
      const m = JSON.parse(e.data);
      if (m.t === "state") setPanel(m.state);
      else if (m.t === "connect4") handlers.connect4.forEach(f => f(m.game));
      return;
    }
    const b = new Uint8Array(e.data);
    if (b[0] === FRAME) handlers.frame.forEach(f => f(b[1], b.subarray(2)));
    else if (b[0] === PAINT) handlers.paint.forEach(f => f(b.subarray(1)));
    else if (b[0] === CANVAS) handlers.canvas.forEach(f => f(b.subarray(1)));
  };
  ws.onclose = () => {
    ws = null;
    handlers.close.forEach(f => f());
    clearTimeout(retry);
    retry = setTimeout(connect, 1000);
  };
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { clearTimeout(retry); if (ws) ws.close(); } else connect();
});
connect();

export const live = {
  // on(type, fn): "frame" (brightness, rgb), "paint" (records), "canvas" (rgb),
  // "connect4" (the game, or null), "open", "close".
  on(type, fn) { handlers[type].add(fn); return () => handlers[type].delete(fn); },
  // paint sends pixel records (5 bytes each: index as uint16 LE, R, G, B).
  paint(records) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    const msg = new Uint8Array(records.length + 1);
    msg[0] = PAINT; msg.set(records, 1);
    ws.send(msg);
    return true;
  },
  // requestCanvas asks for the whole painting; it arrives as a "canvas" event.
  requestCanvas() { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: "canvas" })); },
  connected: () => !!ws && ws.readyState === WebSocket.OPEN,
};
