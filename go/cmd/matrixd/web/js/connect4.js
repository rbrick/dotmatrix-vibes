// Connect 4.

// --- Connect 4 ---
let c4 = null;
for (let i = 0; i < 42; i++) $("c4board").append(document.createElement("div"));

function drawC4(g) {
  c4 = g;
  const cells = $("c4board").children;
  const win = new Set((g.winLine || []).map(([r, c]) => r * 7 + c));
  g.board.forEach((row, r) => row.forEach((d, c) => {
    const el = cells[r * 7 + c];
    el.className = [d, win.has(r * 7 + c) ? "win" : "", c === g.cursor ? "cursor" : ""].join(" ");
  }));
  const name = d => g.vsComputer ? (d === "red" ? "You" : "Computer") : (d === "red" ? "Red" : "Yellow");
  const score = `${g.score.red}–${g.score.yellow}`;
  $("c4status").textContent =
    g.winner ? `${name(g.winner)} ${g.vsComputer && g.winner === "red" ? "win" : "wins"}! (${score})` :
    g.draw ? `Draw (${score})` :
    g.thinking ? `Computer is thinking… (${score})` : `${name(g.turn)} to play (${score})`;
}

async function c4call(path, body) {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (r.ok) drawC4(await r.json());
  else if (r.status !== 409) alert(await r.text());
}

$("c4new").addEventListener("click", e => {
  e.currentTarget.blur(); // so Space/Enter afterwards drop a disc instead of restarting
  c4call("/api/connect4/new", {
    vsComputer: $("c4mode").value === "cpu", difficulty: $("c4diff").value, cpuFirst: $("c4cpufirst").checked,
  });
});
$("c4board").addEventListener("click", e => {
  const i = [...$("c4board").children].indexOf(e.target);
  if (i >= 0 && c4) c4call("/api/connect4/move", { column: i % 7 });
});
document.addEventListener("keydown", e => {
  if (!c4 || e.target.closest("input, textarea, select") || e.metaKey || e.ctrlKey) return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    c4call("/api/connect4/cursor", { delta: e.key === "ArrowLeft" ? -1 : 1 });
  } else if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
    c4call("/api/connect4/move", {});
  } else return;
  e.preventDefault();
});
// Pick up computer moves and changes made elsewhere.
setInterval(async () => {
  const r = await fetch("/api/connect4");
  if (r.ok) drawC4(await r.json());
  else { c4 = null; $("c4status").textContent = "No game on the panel. Start one above."; }
}, 400);
