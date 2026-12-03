/**
 * Intento di sviluppo: pagina unica servita su GET /, con CSS e JS inline, che usa
 * solo le API esistenti. Nessuna dipendenza e nessun build. Il testo delle note
 * viene inserito solo con textContent, mai con innerHTML, per evitare XSS.
 */
export const page = `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Note operative</title>
<style>
:root{--bg:#f6f7f9;--fg:#1d2330;--card:#fff;--line:#d5d9e0;--accent:#1f5fd1;--danger:#b3261e;--muted:#5b6475}
*{box-sizing:border-box}
body{margin:0;font:16px/1.4 system-ui,sans-serif;background:var(--bg);color:var(--fg)}
main{max-width:720px;margin:0 auto;padding:16px}
h1{font-size:1.4rem;margin:0 0 12px}
input,select,textarea,button{font:inherit;padding:10px;border:1px solid var(--line);border-radius:8px;background:#fff;color:inherit;min-height:44px}
textarea{width:100%;min-height:90px}
button{cursor:pointer;background:var(--accent);color:#fff;border-color:var(--accent)}
button.secondary{background:#fff;color:var(--accent)}
button.danger{background:#fff;color:var(--danger);border-color:var(--danger)}
button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #8ab4ff;outline-offset:1px}
.row{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
.row>*{flex:1 1 140px}
form,.note{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px;margin-bottom:12px}
label{display:block;font-size:.85rem;color:var(--muted);margin-bottom:2px}
.field{flex:1 1 140px}
.field input,.field select{width:100%}
ul{list-style:none;padding:0;margin:0}
.note h2{font-size:1.05rem;margin:0 0 4px;overflow-wrap:anywhere}
.note p{margin:4px 0 8px;white-space:pre-wrap;overflow-wrap:anywhere}
.meta{font-size:.85rem;color:var(--muted)}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.actions button{flex:1 1 90px}
#msg{min-height:1.4em;color:var(--danger);margin-bottom:8px}
.empty{color:var(--muted);text-align:center;padding:16px}
.pager{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}
.pager[hidden]{display:none}
.pager #count{flex:1 1 100%;color:var(--muted);font-size:.9rem}
.pager button{flex:1 1 120px;min-height:44px}
button:disabled{opacity:.45;cursor:not-allowed}
</style>
</head>
<body>
<main>
<h1>Note operative</h1>
<div class="row">
  <input type="search" name="q" placeholder="Cerca nelle note" aria-label="Cerca nelle note">
  <select id="fstatus" aria-label="Filtra per stato">
    <option value="">Tutti gli stati</option>
    <option value="OPEN">Aperta</option>
    <option value="IN_PROGRESS">In corso</option>
    <option value="CLOSED">Chiusa</option>
    <option value="ARCHIVED">Archiviata</option>
  </select>
</div>
<div id="msg" role="alert"></div>
<form id="form">
  <h2 id="formTitle" style="font-size:1.05rem;margin:0 0 8px">Nuova nota</h2>
  <div class="row">
    <div class="field"><label for="title">Titolo</label><input id="title" name="title" required maxlength="200"></div>
    <div class="field"><label for="author">Autore</label><input id="author" name="author" required maxlength="120"></div>
    <div class="field"><label for="context">Contesto (cliente, progetto)</label><input id="context" name="context" required maxlength="200"></div>
  </div>
  <div class="row">
    <div class="field"><label for="type">Tipo</label><select id="type" name="type">
      <option value="INFO">Info</option><option value="REQUEST">Richiesta</option><option value="ISSUE">Problema</option>
      <option value="DECISION">Decisione</option><option value="TASK">Attività</option><option value="FOLLOW_UP">Follow-up</option>
    </select></div>
    <div class="field"><label for="status">Stato</label><select id="status" name="status">
      <option value="OPEN">Aperta</option><option value="IN_PROGRESS">In corso</option>
      <option value="CLOSED">Chiusa</option><option value="ARCHIVED">Archiviata</option>
    </select></div>
    <div class="field"><label for="priority">Priorità (1-5)</label><select id="priority" name="priority">
      <option value="">Nessuna</option><option>1</option><option>2</option><option>3</option><option>4</option><option>5</option>
    </select></div>
  </div>
  <label for="content">Testo</label>
  <textarea id="content" name="content" required maxlength="10000"></textarea>
  <div class="actions">
    <button type="submit" id="save">Aggiungi nota</button>
    <button type="button" id="cancel" class="secondary" hidden>Annulla modifica</button>
  </div>
</form>
<ul id="list"></ul>
<nav class="pager" id="pager" aria-label="Paginazione note" hidden>
  <span id="count" aria-live="polite"></span>
  <button type="button" id="prev" class="secondary">&lsaquo; Precedenti</button>
  <button type="button" id="next" class="secondary">Successive &rsaquo;</button>
</nav>
</main>
<script>
const $=id=>document.getElementById(id);
const q=document.querySelector('[name=q]');
const STATUS={OPEN:'Aperta',IN_PROGRESS:'In corso',CLOSED:'Chiusa',ARCHIVED:'Archiviata'};
let notes=[],editingId=null,page=1,total=0,pageSize=20,busy=false;
async function api(method,url,body){
  const res=await fetch(url,{method,headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
  if(res.status===204)return null;
  const data=await res.json();
  if(!res.ok)throw new Error(data.message||'Errore');
  return data;
}
function say(text){$('msg').textContent=text||'';}
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function btn(label,cls,fn){const b=el('button',label,cls);b.type='button';b.onclick=fn;return b;}
async function run(fn){try{say('');await fn();}catch(e){say(e.message);}}
async function load(){
  const p=new URLSearchParams();
  if(q.value.trim())p.set('q',q.value.trim());
  if($('fstatus').value)p.set('status',$('fstatus').value);
  p.set('page',page);
  const prevPage=page;let ok=false;
  busy=true;renderPager();
  try{
    let data=await api('GET','/notes?'+p);
    const last=Math.max(1,Math.ceil(data.total/data.pageSize));
    if(data.items.length===0&&data.total>0&&page>last){page=last;p.set('page',page);data=await api('GET','/notes?'+p);}
    notes=data.items;total=data.total;pageSize=data.pageSize;ok=true;
  }finally{busy=false;if(!ok){page=prevPage;renderPager();}}
  render();
}
function renderPager(){
  const last=Math.max(1,Math.ceil(total/pageSize));
  $('pager').hidden=total<=pageSize;
  $('count').textContent=total<=pageSize?'':'Pagina '+page+' di '+last+' · '+total+' note';
  $('prev').disabled=busy||page<=1;
  $('next').disabled=busy||page>=last;
}
function goTo(n){page=n;run(load);}
$('prev').onclick=()=>goTo(page-1);
$('next').onclick=()=>goTo(page+1);
function render(){
  const list=$('list');list.replaceChildren();
  renderPager();
  if(!notes.length){list.append(el('li','Nessuna nota trovata.','empty'));return;}
  for(const n of notes){
    const li=el('li',undefined,'note');
    li.append(el('h2',n.title));
    li.append(el('p',n.content));
    li.append(el('div',STATUS[n.status]+' · '+n.type+(n.priority?' · priorità '+n.priority:'')+' · '+n.author+' · '+n.context,'meta'));
    const a=el('div',undefined,'actions');
    a.append(btn('Modifica','secondary',()=>edit(n)));
    if(n.status!=='CLOSED')a.append(btn('Chiudi','secondary',()=>run(async()=>{await api('PATCH','/notes/'+n.id,{status:'CLOSED'});await load();})));
    else a.append(btn('Riapri','secondary',()=>run(async()=>{await api('PATCH','/notes/'+n.id,{status:'OPEN'});await load();})));
    a.append(btn('Elimina','danger',()=>{if(confirm('Eliminare la nota "'+n.title+'"?'))run(async()=>{await api('DELETE','/notes/'+n.id);if(editingId===n.id)reset();await load();});}));
    li.append(a);list.append(li);
  }
}
function edit(n){
  editingId=n.id;
  for(const k of ['title','author','context','type','status','content'])$(k).value=n[k];
  $('priority').value=n.priority||'';
  $('formTitle').textContent='Modifica nota';$('save').textContent='Salva modifiche';$('cancel').hidden=false;
  $('form').scrollIntoView({behavior:'smooth'});
}
function reset(){
  editingId=null;$('form').reset();
  $('formTitle').textContent='Nuova nota';$('save').textContent='Aggiungi nota';$('cancel').hidden=true;
}
$('cancel').onclick=reset;
$('form').onsubmit=e=>{
  e.preventDefault();
  run(async()=>{
    const body={};
    for(const k of ['title','author','context','type','status','content'])body[k]=$(k).value;
    if($('priority').value)body.priority=Number($('priority').value);
    const wasEditing=!!editingId;
    if(wasEditing)await api('PATCH','/notes/'+editingId,body);
    else await api('POST','/notes',body);
    reset();if(!wasEditing)page=1;await load();
  });
};
q.oninput=()=>{page=1;run(load);};$('fstatus').onchange=()=>{page=1;run(load);};
run(load);
</script>
</body>
</html>`;
