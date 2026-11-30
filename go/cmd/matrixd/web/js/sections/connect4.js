// The Games tab: Connect 4 on the panel, played here or with a controller.
import { html, useEffect, useState } from "../../vendor/preact-htm.js";
import { live } from "../lib/live.js";
import { Button, Buttons, Card, Check, Hint, Row, Section, SelectField } from "../lib/ui.js";

export function Connect4() {
  const [game, setGame] = useState(null);
  const [opts, setOpts] = useState({ mode: "cpu", difficulty: "normal", cpuFirst: false });
  const send = async (path, body) => {
    const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) setGame(await r.json());
    else if (r.status !== 409) alert(await r.text());
  };
  // The game arrives over the live connection whenever it changes: moves made
  // here, on a controller or another page, and the computer's replies.
  useEffect(() => live.on("connect4", setGame), []);
  useEffect(() => {
    const keys = e => {
      if (!game || e.target.closest("input, textarea, select") || e.metaKey || e.ctrlKey) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") send("/api/connect4/cursor", { delta: e.key === "ArrowLeft" ? -1 : 1 });
      else if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") send("/api/connect4/move", {});
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  }, [game]);

  const g = game, win = new Set(((g && g.winLine) || []).map(([r, c]) => r * 7 + c));
  const name = d => g.vsComputer ? (d === "red" ? "You" : "Computer") : (d === "red" ? "Red" : "Yellow");
  const score = g && `${g.score.red}–${g.score.yellow}`;
  const status = !g ? "No game on the panel. Start one above." :
    g.winner ? `${name(g.winner)} ${g.vsComputer && g.winner === "red" ? "win" : "wins"}! (${score})` :
    g.draw ? `Draw (${score})` : g.thinking ? `Computer is thinking… (${score})` : `${name(g.turn)} to play (${score})`;
  return html`<${Section} title="Connect 4">
    <${Card} id="c4">
      <${Row}>
        <${SelectField} label="Opponent" value=${opts.mode} onChange=${mode => setOpts({ ...opts, mode })} options=${[["cpu", "Computer"], ["2p", "Two players"]]} />
        <${SelectField} label="Difficulty" value=${opts.difficulty} onChange=${difficulty => setOpts({ ...opts, difficulty })}
          options=${["easy", "normal", "hard"].map(d => [d, d])} />
      <//>
      <${Check} label="Computer goes first" checked=${opts.cpuFirst} onChange=${cpuFirst => setOpts({ ...opts, cpuFirst })} />
      <${Buttons}>
        <button type="button" class="primary" onClick=${e => { e.currentTarget.blur(); // so Space/Enter then drop a disc
          send("/api/connect4/new", { vsComputer: opts.mode === "cpu", difficulty: opts.difficulty, cpuFirst: opts.cpuFirst }); }}>New game</button>
      <//>
      <div id="c4status">${status}</div>
      <div id="c4board" aria-label="Board: click a column to drop a disc">
        ${Array.from({ length: 42 }, (_, i) => {
          const r = Math.floor(i / 7), c = i % 7, d = g ? g.board[r][c] : "";
          return html`<div class=${[d, win.has(i) ? "win" : "", g && c === g.cursor ? "cursor" : ""].join(" ")}
            onClick=${() => g && send("/api/connect4/move", { column: c })}></div>`;
        })}
      </div>
      <${Hint}>Click a column, or use ← → and Enter / Space / ↓.<//>
    <//>
  <//>`;
}
