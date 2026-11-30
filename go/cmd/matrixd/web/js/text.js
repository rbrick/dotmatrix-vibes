// Brightness, and the emoji and Poké Ball pickers for text.

$("brightness").addEventListener("change", () => call("/api/brightness", { brightness: Number($("brightness").value) }));

function insertAtCursor(str) {
  const t = $("text"), at = t.selectionStart;
  t.setRangeText(str, at, t.selectionEnd, "end");
  t.focus();
}

fetch("/api/pokemon/balls").then(r => r.json()).then(list => {
  for (const b of list) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.title = `${b.name} :${b.shortcode}:`;
    const img = new Image();
    img.src = `/api/pokemon/balls/${b.shortcode}.png`;
    img.alt = b.name;
    img.loading = "lazy";
    btn.append(img);
    btn.addEventListener("click", () => insertAtCursor(`:${b.shortcode}:`));
    $("balls").append(btn);
  }
});

fetch("/api/emoji").then(r => r.json()).then(list => {
  for (const e of list) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = e.char;
    b.title = `:${e.name}:`;
    b.addEventListener("click", () => insertAtCursor(e.char));
    $("emoji").append(b);
  }
});
