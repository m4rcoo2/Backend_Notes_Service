/**
 * Intento di sviluppo: pagina unica servita su GET /, con CSS e JS inline e nessuna
 * dipendenza, che usa solo le API REST esistenti. Il testo delle note entra nel DOM
 * solo tramite textContent/value, mai come HTML, per evitare XSS.
 */
export const page = `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Note operative</title>
<style>
  *{box-sizing:border-box}
  body{font-family:system-ui,sans-serif;margin:0 auto;padding:12px;max-width:720px;color:#1b1b1b;background:#f6f6f4}
  h1{font-size:1.4rem;margin:.2em 0 .6em}
  input,select,textarea,button{font:inherit;padding:10px;border:1px solid #888;border-radius:6px;background:#fff;min-height:44px}
  button{cursor:pointer;background:#1f4fd8;color:#fff;border-color:#1f4fd8}
  button.secondary{background:#fff;color:#1b1b1b;border-color:#888}
  button.danger{background:#fff;color:#a40000;border-color:#a40000}
  .row{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
  .row>*{flex:1 1 140px}
  form.card,li{background:#fff;border:1px solid #ccc;border-radius:8px;padding:12px;margin-bottom:10px}
  form.card{display:grid;gap:8px}
  ul{list-style:none;padding:0;margin:0}
  .meta{color:#555;font-size:.85rem}
  .content{white-space:pre-wrap;margin:.4em 0}
  .badge{display:inline-block;padding:2px 8px;border-radius:10px;background:#e3e8f8;font-size:.8rem}
  .actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
  #msg{color:#a40000;min-height:1.2em}
</style>
</head>
<body>
<h1>Note operative</h1>
<div class="row">
  <input type="search" name="q" placeholder="Cerca nelle note" aria-label="Cerca">
  <select id="filter-status" aria-label="Filtra per stato">
    <option value="">Tutti gli stati</option>
    <option value="OPEN">OPEN</option>
    <option value="IN_PROGRESS">IN_PROGRESS</option>
    <option value="CLOSED">CLOSED</option>
    <option value="ARCHIVED">ARCHIVED</option>
  </select>
</div>
<p id="msg" role="alert"></p>
<form id="new" class="card">
  <strong>Nuova nota</strong>
  <input name="title" placeholder="Titolo" required aria-label="Titolo">
  <textarea name="content" placeholder="Testo" required rows="3" aria-label="Testo"></textarea>
  <div class="row">
    <input name="author" placeholder="Autore" required aria-label="Autore">
    <input name="context" placeholder="Contesto (es. cliente)" required aria-label="Contesto">
    <select name="type" aria-label="Tipo">
      <option>INFO</option><option>REQUEST</option><option>ISSUE</option>
      <option>DECISION</option><option>TASK</option><option>FOLLOW_UP</option>
    </select>
  </div>
  <button type="submit">Aggiungi nota</button>
</form>
<ul id="list"></ul>
<script>
var STATUSES = ["OPEN", "IN_PROGRESS", "CLOSED", "ARCHIVED"];
var list = document.getElementById("list");
var msg = document.getElementById("msg");
var qInput = document.querySelector("[name=q]");
var statusSel = document.getElementById("filter-status");

// Chiamata alle API esistenti: metodi POST, PATCH, DELETE e GET su /notes.
function api(method, url, body) {
  return fetch(url, {
    method: method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined
  }).then(function (r) {
    if (r.status === 204) return null;
    return r.json().then(function (data) {
      if (!r.ok) throw new Error(data.message || "Errore");
      return data;
    });
  });
}

function el(tag, text, cls) {
  var e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function button(label, cls, fn) {
  var b = el("button", label, cls);
  b.type = "button";
  b.onclick = fn;
  return b;
}

function fail(err) { msg.textContent = err.message; }

function editForm(note) {
  var f = el("form");
  f.className = "card";
  var t = el("input"); t.value = note.title; t.required = true; t.setAttribute("aria-label", "Titolo");
  var c = el("textarea"); c.value = note.content; c.rows = 3; c.required = true; c.setAttribute("aria-label", "Testo");
  var s = el("select"); s.setAttribute("aria-label", "Stato");
  STATUSES.forEach(function (v) {
    var o = el("option", v); o.value = v; if (v === note.status) o.selected = true; s.appendChild(o);
  });
  var save = el("button", "Salva"); save.type = "submit";
  f.append(t, c, s, save, button("Annulla", "secondary", load));
  f.onsubmit = function (e) {
    e.preventDefault();
    api("PATCH", "/notes/" + note.id, { title: t.value, content: c.value, status: s.value })
      .then(load).catch(fail);
  };
  return f;
}

function render(notes) {
  list.textContent = "";
  if (notes.length === 0) list.appendChild(el("li", "Nessuna nota trovata."));
  notes.forEach(function (n) {
    var li = el("li");
    li.appendChild(el("strong", n.title));
    li.appendChild(document.createTextNode(" "));
    li.appendChild(el("span", n.status, "badge"));
    li.appendChild(el("div", n.content, "content"));
    li.appendChild(el("div", n.type + " · " + n.author + " · " + n.context, "meta"));
    var actions = el("div", undefined, "actions");
    actions.appendChild(button("Modifica", "secondary", function () { li.replaceChildren(editForm(n)); }));
    if (n.status !== "CLOSED") {
      actions.appendChild(button("Chiudi", "secondary", function () {
        api("PATCH", "/notes/" + n.id, { status: "CLOSED" }).then(load).catch(fail);
      }));
    }
    actions.appendChild(button("Elimina", "danger", function () {
      if (confirm("Eliminare la nota?")) api("DELETE", "/notes/" + n.id).then(load).catch(fail);
    }));
    li.appendChild(actions);
    list.appendChild(li);
  });
}

function load() {
  var p = new URLSearchParams();
  if (qInput.value.trim()) p.set("q", qInput.value.trim());
  if (statusSel.value) p.set("status", statusSel.value);
  msg.textContent = "";
  return api("GET", "/notes?" + p.toString()).then(render).catch(fail);
}

document.getElementById("new").onsubmit = function (e) {
  e.preventDefault();
  var f = e.target;
  api("POST", "/notes", {
    title: f.title.value, content: f.content.value, author: f.author.value,
    context: f.context.value, type: f.type.value, status: "OPEN"
  }).then(function () { f.reset(); return load(); }).catch(fail);
};
qInput.oninput = load;
statusSel.onchange = load;
load();
</script>
</body>
</html>`;
