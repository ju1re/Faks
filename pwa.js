'use strict';
/* Dodatki za telefon: bralnik PDF, prenos za delo brez povezave, meni na dotik. */
(()=>{
const F=window.UC_SEZNAM.files,rel=u=>{try{const x=new URL(u,location.href),b=new URL('./',location.href).href;if(!x.href.startsWith(b))return null;return{p:decodeURIComponent(x.href.split(/[?#]/)[0].slice(b.length)),h:x.hash}}catch(e){return null}};
// ---------- bralnik ----------
let lib=null;const pdfjs=()=>lib||(lib=import('./pdfjs/pdf.min.mjs').then(m=>{m.GlobalWorkerOptions.workerSrc='pdfjs/pdf.worker.min.mjs';return m}).catch(e=>{lib=null;throw e}));
function shell(title){const v=document.createElement('div');v.className='uc-v';v.innerHTML='<header><button class="x" aria-label="Zapri">✕</button><b></b><span class="t" style="display:flex;gap:6px;align-items:center"></span></header><div class="uc-b"></div>';v.querySelector('b').textContent=title;document.body.appendChild(v);document.body.style.overflow='hidden';
 history.pushState({uc:1},'');v.querySelector('.x').onclick=()=>history.back();return v}
addEventListener('popstate',()=>{const a=document.querySelectorAll('.uc-v');if(a.length){const v=a[a.length-1];v._end&&v._end();v.remove();if(a.length===1)document.body.style.overflow=''}});
const name=p=>p.split('/').pop().replace(/\.\w+$/,'').replace(/_/g,' ');
async function pdf(p,h){const v=shell(name(p)),b=v.querySelector('.uc-b'),t=v.querySelector('.t');b.innerHTML='<p>Odpiram …</p>';let doc,io,dead=false;v._end=()=>{dead=true;io&&io.disconnect();doc&&doc.loadingTask.destroy()};
 try{const L=await pdfjs();doc=await L.getDocument({url:new URL(p.split('/').map(encodeURIComponent).join('/'),location.href).href,disableRange:true,disableStream:true,cMapUrl:'pdfjs/cmaps/',cMapPacked:true,standardFontDataUrl:'pdfjs/standard_fonts/',wasmUrl:'pdfjs/wasm/',iccUrl:'pdfjs/iccs/'}).promise}catch(e){if(!dead)b.innerHTML='<p>Datoteke ni bilo mogoče odpreti. Če si brez interneta, jo prej prenesi (gumb 📥).</p>';return}
 if(dead){doc.loadingTask.destroy();return}
 let zoom=1,gen=0;const n=doc.numPages,first=(await doc.getPage(1)).getViewport({scale:1});b.innerHTML='';
 t.innerHTML='<input inputmode="numeric" aria-label="Stran"><span></span><button aria-label="Pomanjšaj">−</button><button aria-label="Povečaj">+</button>';const inp=t.querySelector('input'),bs=t.querySelectorAll('button');t.querySelector('span').textContent='/ '+n;
 const boxes=[];for(let i=1;i<=n;i++){const d=document.createElement('div');d.className='pg-c';d._n=i;d._r=first.height/first.width;b.appendChild(d);boxes.push(d)}
 const size=()=>{const w=Math.min(b.clientWidth,1000)*zoom;for(const d of boxes){d.style.width=w+'px';d.style.height=w*d._r+'px'}};size();
 const jobs=new Map();
 async function draw(d){const g=gen;if(d._g===g)return;d._g=g;const pg=await doc.getPage(d._n);if(dead||g!==gen)return;const vp=pg.getViewport({scale:1}),r=vp.height/vp.width;if(Math.abs(r-d._r)>.01){d._r=r;d.style.height=d.clientWidth*r+'px'}
  const s=Math.min(d.clientWidth/vp.width*Math.min(devicePixelRatio||1,2.5),Math.sqrt(9e6/(vp.width*vp.height))),V=pg.getViewport({scale:s}),c=document.createElement('canvas');c.width=V.width;c.height=V.height;const k=pg.render({canvas:c,canvasContext:c.getContext('2d'),viewport:V});jobs.set(d,k);
  try{await k.promise;if(g===gen&&d._g===g)d.replaceChildren(c)}catch(e){}finally{jobs.get(d)===k&&jobs.delete(d)}}
 const clear=d=>{d._g=-1;const k=jobs.get(d);k&&k.cancel();d.replaceChildren()};
 io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting?draw(e.target):clear(e.target)),{root:b,rootMargin:'100% 0px'});boxes.forEach(d=>io.observe(d));
 const go=i=>{i=Math.max(1,Math.min(n,i|0||1));b.scrollTop=boxes[i-1].offsetTop-b.offsetTop};
 const cur=()=>{const y=b.scrollTop+b.offsetTop+b.clientHeight/3;let lo=0,hi=n-1;while(lo<hi){const m=(lo+hi+1)>>1;boxes[m].offsetTop<=y?lo=m:hi=m-1}return lo+1};
 b.onscroll=()=>{if(document.activeElement!==inp)inp.value=cur()};inp.onchange=()=>{go(+inp.value);inp.blur()};
 const re=()=>{if(dead){removeEventListener('resize',re);return}const c=cur();gen++;size();go(c);boxes.forEach(d=>{if(d.firstChild||d._g===gen-1)draw(d)})};
 bs[0].onclick=()=>{zoom=Math.max(1,zoom/1.35);re()};bs[1].onclick=()=>{zoom=Math.min(4,zoom*1.35);re()};addEventListener('resize',re);
 const m=/page=(\d+)/.exec(h||'');inp.value=m?+m[1]:1;if(m)go(+m[1])}
function page(p,h){const v=shell(name(p)),f=document.createElement('iframe');f.src=p+(h||'');hook(f);v.querySelector('.uc-b').appendChild(f)}
async function save(p){try{const r=await fetch(p);if(!r.ok)throw 0;const a=document.createElement('a');a.href=URL.createObjectURL(new File([await r.blob()],p.split('/').pop(),{type:'application/octet-stream'}));a.download=p.split('/').pop();document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}catch(e){alertBox('Datoteke ni bilo mogoče prenesti. Preveri povezavo.')}}
function alertBox(t){const m=document.createElement('div');m.className='modal';m.innerHTML='<div class="mbox"><p></p><button class="btn">V redu</button></div>';m.querySelector('p').textContent=t;m.querySelector('button').onclick=()=>m.remove();document.body.appendChild(m)}
function click(e){const a=e.target.closest&&e.target.closest('a[href]');if(!a)return;const x=rel(a.href);if(!x||!F[x.p])return;
 if(/\.apkg$/i.test(x.p)){e.preventDefault();save(x.p);return}
 const own=a.ownerDocument!==document;if(own&&a.getAttribute('href').startsWith('#'))return;
 e.preventDefault();e.stopPropagation();/\.pdf$/i.test(x.p)?pdf(x.p,x.h):page(x.p,x.h)}
function hook(f){f.addEventListener('load',()=>{try{f.contentDocument.addEventListener('click',click,true)}catch(e){}})}
document.addEventListener('click',click,true);
new MutationObserver(()=>{document.querySelectorAll('iframe.dok').forEach(f=>{if(!f._h){f._h=1;hook(f);try{f.contentDocument.readyState==='complete'&&f.contentDocument.addEventListener('click',click,true)}catch(e){}}});document.body.classList.toggle('uc-video',!!document.querySelector('#sw'))}).observe(document.body,{childList:true,subtree:true});
// ---------- prenos za brez povezave ----------
const url=id=>new URL('v/'+id.slice(0,2)+'/'+id+'.bin',location.href).href,mb=n=>n>1e6?Math.round(n/1e6)+' MB':Math.max(1,Math.round(n/1e3))+' KB';
const refs=new Map();function docsOf(id){if(!refs.has(id)){const s=JSON.stringify(D.find(p=>p.id===id));refs.set(id,Object.keys(F).filter(p=>p.startsWith('gradivo/zakoni/')&&s.includes(p)))}return refs.get(id)}
function sets(){return D.map(p=>({ime:p.ime,k:p.id,a:Object.keys(F).filter(f=>f.startsWith('audio/'+p.id+'-')||f.startsWith('gradivo/besedila/'+p.id+'-')),b:Object.keys(F).filter(f=>f.startsWith('gradivo/'+p.id+'/')).concat(docsOf(p.id))})).filter(s=>s.a.length||s.b.length)}
let run=null;
async function offline(){const m=document.createElement('div');m.className='modal';m.innerHTML='<div class="mbox uc-o"><h3 class="t" style="margin-top:0">Uporaba brez interneta</h3><p class="muted">Prenesi predmet, da videi, glas in skripte delujejo brez povezave. Prenašaj prek Wi-Fi in pusti aplikacijo odprto, dokler se ne konča.</p><div class="l">Preverjam …</div><div class="s" style="margin:12px 0"></div><button class="btn o c">Zapri</button></div>';document.body.appendChild(m);m.querySelector('.c').onclick=()=>m.remove();
 const l=m.querySelector('.l'),st=m.querySelector('.s');
 async function draw(){const c=await caches.open('uc-data'),have=new Set((await c.keys()).map(r=>r.url));l.innerHTML='';const tb=document.createElement('table');
  for(const s of sets())for(const[k,lab]of[['a','videi, glas, skripte'],['b','PDF-ji']]){if(!s[k].length)continue;const miss=s[k].filter(f=>!have.has(url(F[f].i))),tr=tb.insertRow();tr.innerHTML='<td><b></b><br><small class="muted"></small></td><td></td>';tr.querySelector('b').textContent=s.ime;tr.querySelector('small').textContent=lab+' · '+mb(s[k].reduce((a,f)=>a+F[f].s,0));
   if(!miss.length)tr.cells[1].textContent='✓ preneseno';else{const b=document.createElement('button');b.className='btn'+(k==='b'?' o':'');b.textContent='Prenesi';b.disabled=!!run;b.onclick=()=>get(miss);tr.cells[1].appendChild(b)}}
  l.appendChild(tb)}
 async function get(list){run=1;await draw();const c=await caches.open('uc-data'),q=[...new Set(list)],n=q.length;let done=0,bad=0,full=false;const show=()=>{st.innerHTML=`<progress max="${n}" value="${done}"></progress><div class="muted">${done} od ${n} datotek</div>`};show();
  let wl=null;try{wl=await navigator.wakeLock.request('screen')}catch(e){}
  await Promise.all(Array.from({length:6},async()=>{while(q.length&&!full){const u=url(F[q.shift()].i);try{if(!await c.match(u)){const r=await fetch(u);if(!r.ok)throw 0;await c.put(u,r)}done++}catch(e){bad++;if(e&&e.name==='QuotaExceededError')full=true}show()}}));
  try{wl&&wl.release()}catch(e){}run=null;st.textContent=full?'Na telefonu zmanjkuje prostora. Sprosti ga nekaj in poskusi znova.':bad?`Preneseno ${done} od ${n}. ${bad} datotek ni uspelo, pritisni Prenesi še enkrat.`:'Končano. Ta predmet zdaj deluje brez interneta.';draw()}
 draw();if(run)st.textContent='Prenos že poteka …'}
// ---------- meni ----------
const old=window.renderNav;window.renderNav=c=>{old(c);const n=document.querySelector('#nav'),b=document.createElement('button');b.className='ib';b.title='Uporaba brez interneta';b.setAttribute('aria-label','Uporaba brez interneta');b.textContent='📥';b.onclick=offline;n.insertBefore(b,n.querySelector('[data-go=backup]'));
 const d=n.querySelector('.dd');d.querySelector('span').onclick=()=>d.classList.toggle('op')};
document.addEventListener('click',e=>{const d=document.querySelector('.dd.op');if(d&&!d.contains(e.target))d.classList.remove('op')});
renderNav('home');
// počisti stare različice datotek
(async()=>{const c=await caches.open('uc-data'),ok=new Set(Object.values(F).map(f=>url(f.i)));for(const r of await c.keys())if(r.url.includes('/v/')&&!ok.has(r.url))c.delete(r)})();
})();
