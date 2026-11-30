/**
 * Intento di sviluppo: pagina unica servita da GET /, con CSS e JS inline e senza
 * dipendenze, che usa solo le API esistenti. Il testo delle note entra nel DOM
 * solo con textContent / value, mai con innerHTML, per evitare XSS.
 */
export const page = `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Note operative</title>
<style>
  :root { color-scheme: light dark; --b: #8886; --ac: #2563eb; }
  * { box-sizing: border-box; }
  body { font: 16px/1.4 system-ui, sans-serif; margin: 0 auto; max-width: 48rem; padding: 1rem; }
  h1 { font-size: 1.4rem; margin: 0 0 1rem; }
  input, select, textarea, button { font: inherit; padding: .6rem; border: 1px solid var(--b); border-radius: .4rem; background: transparent; color: inherit; min-height: 2.75rem; }
  button { cursor: pointer; background: var(--ac); border-color: var(--ac); color: #fff; }
  button.sec { background: transparent; color: inherit; border-color: var(--b); }
  button.del { background: #b91c1c; border-color: #b91c1c; }
  .bar, form.new, .actions { display: flex; flex-wrap: wrap; gap: .5rem; }
  .bar > input { flex: 1 1 12rem; }
  form.new { flex-direction: column; margin: 1rem 0; padding: .75rem; border: 1px solid var(--b); border-radius: .5rem; }
  form.new .row { display: flex; flex-wrap: wrap; gap: .5rem; }
  form.new .row > * { flex: 1 1 10rem; }
  details > summary { cursor: pointer; font-weight: 600; margin-top: 1rem; }
  ul { list-style: none; padding: 0; margin: 1rem 0; }
  li { border: 1px solid var(--b); border-radius: .5rem; padding: .75rem; margin-bottom: .75rem; }
  li h2 { font-size: 1.05rem; margin: 0 0 .25rem; overflow-wrap: anywhere; }
  li p { margin: .25rem 0 .5rem; white-space: pre-wrap; overflow-wrap: anywhere; }
  .meta { font-size: .85rem; opacity: .75; }
  .badge { font-size: .75rem; border: 1px solid var(--b); border-radius: 1rem; padding: .1rem .5rem; margin-left: .25rem; }
  #msg { color: #b91c1c; min-height: 1.4rem; }
  .edit { display: flex; flex-direction: column; gap: .5rem; }
</style>
</head>
<body>
<h1>Note operative</h1>
<div class="bar">
  <input type="search" name="q" placeholder="Cerca nelle note" aria-label="Cerca">
  <select id="status" aria-label="Filtra per stato">
    <option value="">Tutti gli stati</option>
    <option value="OPEN">Aperte</option>
    <option value="IN_PROGRESS">In corso</option>
    <option value="CLOSED">Chiuse</option>
    <option value="ARCHIVED">Archiviate</option>
  </select>
</div>
<details>
  <summary>Nuova nota</summary>
  <form class="new" id="new">
    <input name="title" placeholder="Titolo" maxlength="200" required>
    <textarea name="content" placeholder="Testo" rows="3" maxlength="10000" required></textarea>
    <div class="row">
      <input name="author" placeholder="Autore" maxlength="120" required>
      <input name="context" placeholder="Contesto (es. cliente)" maxlength="200" required>
    </div>
    <div class="row">
      <select name="type" aria-label="Tipo">
        <option value="INFO">Info</option><option value="REQUEST">Richiesta</option>
        <option value="ISSUE">Problema</option><option value="DECISION">Decisione</option>
        <option value="TASK">Attività</option><option value="FOLLOW_UP">Follow-up</option>
      </select>
      <input name="priority" type="number" min="1" max="5" placeholder="Priorità 1-5 (facoltativa)">
    </div>
    <button type="submit">Aggiungi</button>
  </form>
</details>
<div id="msg" role="alert"></div>
<ul id="list"></ul>
<script>
const STATUSES = { OPEN: "Aperta", IN_PROGRESS: "In corso", CLOSED: "Chiusa", ARCHIVED: "Archiviata" };
const list = document.getElementById("list");
const msg = document.getElementById("msg");
const qInput = document.querySelector("[name=q]");
const statusSel = document.getElementById("status");

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Errore");
  return data;
}

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function btn(label, cls, fn) {
  const b = el("button", label, cls);
  b.type = "button";
  b.onclick = () => run(fn);
  return b;
}

async function run(fn) {
  msg.textContent = "";
  try { await fn(); await load(); } catch (e) { msg.textContent = e.message; }
}

function renderNote(n) {
  const li = el("li");
  const h = el("h2", n.title);
  h.append(el("span", STATUSES[n.status] || n.status, "badge"));
  li.append(h, el("p", n.content));
  li.append(el("div", n.type + " · " + n.author + " · " + n.context + (n.priority ? " · priorità " + n.priority : ""), "meta"));
  const actions = el("div", undefined, "actions");
  const st = el("select");
  st.setAttribute("aria-label", "Cambia stato");
  for (const [v, l] of Object.entries(STATUSES)) {
    const o = el("option", l); o.value = v; o.selected = v === n.status; st.append(o);
  }
  st.onchange = () => run(() => api("PATCH", "/notes/" + n.id, { status: st.value }));
  actions.append(st);
  actions.append(btn("Modifica", "sec", async () => { li.replaceWith(renderEdit(n)); }));
  actions.append(btn("Elimina", "del", async () => {
    if (confirm("Eliminare questa nota?")) await api("DELETE", "/notes/" + n.id);
  }));
  li.append(actions);
  return li;
}

function renderEdit(n) {
  const li = el("li", undefined, "edit");
  const t = el("input"); t.value = n.title; t.maxLength = 200;
  const c = el("textarea"); c.value = n.content; c.rows = 4;
  li.append(t, c);
  const row = el("div", undefined, "actions");
  row.append(btn("Salva", "", () => api("PATCH", "/notes/" + n.id, { title: t.value, content: c.value })));
  const cancel = el("button", "Annulla", "sec"); cancel.type = "button"; cancel.onclick = () => load();
  row.append(cancel);
  li.append(row);
  return li;
}

async function load() {
  const p = new URLSearchParams();
  if (qInput.value.trim()) p.set("q", qInput.value.trim());
  if (statusSel.value) p.set("status", statusSel.value);
  try {
    const notes = await api("GET", "/notes?" + p);
    list.replaceChildren(...notes.map(renderNote));
    if (notes.length === 0) list.append(el("li", "Nessuna nota."));
  } catch (e) { msg.textContent = e.message; }
}

document.getElementById("new").onsubmit = (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const body = { status: "OPEN" };
  for (const k of ["title", "content", "author", "context", "type"]) body[k] = f.get(k);
  if (f.get("priority")) body.priority = Number(f.get("priority"));
  run(async () => { await api("POST", "/notes", body); e.target.reset(); });
};
qInput.oninput = load;
statusSel.onchange = load;
load();
</script>
</body>
</html>`;
