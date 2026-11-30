// PROTOTIPO USA E GETTA (idea A): pagina unica servita su GET /, JS inline, nessuna dipendenza.
export const page = `<!doctype html><html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Note</title></head><body>
<h1>Note</h1>
<input type="search" name="q" placeholder="Cerca"><select id="status"><option value="">Tutti</option><option>OPEN</option><option>IN_PROGRESS</option><option>CLOSED</option></select>
<form id="new"><input name="title" placeholder="Titolo" required><input name="content" placeholder="Testo" required><button>Aggiungi</button></form>
<ul id="list"></ul>
<script>
const api=(m,u,b)=>fetch(u,{method:m,headers:{'content-type':'application/json'},body:b&&JSON.stringify(b)}).then(r=>r.status==204?null:r.json());
async function load(){const q=document.querySelector('[name=q]').value,s=document.getElementById('status').value;
const n=await api('GET','/notes?'+new URLSearchParams({...(q&&{q}),...(s&&{status:s})}));
list.innerHTML=n.map(x=>'<li>'+x.title+' ['+x.status+'] <button data-id="'+x.id+'" data-a="PATCH">Chiudi</button> <button data-id="'+x.id+'" data-a="DELETE">Elimina</button></li>').join('')}
list.onclick=async e=>{const d=e.target.dataset;if(!d.id)return;
if(d.a==='DELETE')await api('DELETE','/notes/'+d.id);else await api('PATCH','/notes/'+d.id,{status:'CLOSED'});load()};
document.getElementById('new').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);
await api('POST','/notes',{title:f.get('title'),content:f.get('content'),author:'web',context:'web',type:'INFO',status:'OPEN'});e.target.reset();load()};
document.querySelector('[name=q]').oninput=load;document.getElementById('status').onchange=load;load();
</script></body></html>`;
