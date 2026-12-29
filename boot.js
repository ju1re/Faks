'use strict';
(async()=>{
const $=s=>document.querySelector(s),msg=t=>{$('#lmsg').textContent=t},un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const idb=()=>new Promise((s,j)=>{const r=indexedDB.open('uc-kljuc',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>s(r.result);r.onerror=()=>j(r.error)});
const kv=async(mode,f)=>{const d=await idb();return new Promise((s,j)=>{const t=d.transaction('kv',mode),q=f(t.objectStore('kv'));t.oncomplete=()=>{d.close();s(q.result)};t.onerror=()=>{d.close();j(t.error)}})};
const tell=m=>new Promise(s=>{const c=new MessageChannel();c.port1.onmessage=()=>s();setTimeout(s,3000);navigator.serviceWorker.controller.postMessage(m,[c.port2])});
if(!('serviceWorker' in navigator)||!window.crypto||!crypto.subtle){msg('Ta brskalnik ne podpira aplikacije. Odpri povezavo v Safariju ali Chromu (ne v zasebnem oknu).');return}
try{await navigator.serviceWorker.register('sw.js',{updateViaCache:'none'});
 if(!navigator.serviceWorker.controller)await Promise.race([new Promise(s=>navigator.serviceWorker.addEventListener('controllerchange',s,{once:true})),new Promise(s=>setTimeout(s,15000))]);
 if(!navigator.serviceWorker.controller){if(!sessionStorage.r){sessionStorage.r=1;location.reload();return}throw 0}}
catch(e){msg('Aplikacije ni bilo mogoče zagnati. Preveri povezavo in poskusi znova.');return}
sessionStorage.removeItem('r');
if(!window.speechSynthesis)window.speechSynthesis={cancel(){},speak(){},getVoices(){return[]}};
navigator.serviceWorker.addEventListener('controllerchange',()=>{const g=$('#geslo');if($('#lock')&&g&&!g.value&&!$('#lform').hidden)location.reload()});
const js=s=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=s;e.onload=ok;e.onerror=()=>no(new Error(s));document.body.appendChild(e)});
const css=h=>new Promise((ok,no)=>{const e=document.createElement('link');e.rel='stylesheet';e.href=h;e.onload=ok;e.onerror=()=>no(new Error(h));document.head.insertBefore(e,document.querySelector('link[href="pwa.css"]'))});
async function start(){msg('Odpiram aplikacijo …');$('#lform').hidden=true;
 const r=await fetch('_seznam');if(!r.ok)throw new Error('seznam '+r.status+' '+(await r.text()).slice(0,120));window.UC_SEZNAM=await r.json();
 await Promise.all([css('player.css'),css('app.css')]);for(const s of['data.js','obveznosti.js'])await js(s);
 $('#shell').hidden=false;await js('app.js');await js('pwa.js');$('#lock').remove();
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}
function ask(t){msg(t);$('#lform').hidden=false}
$('#pokazi').onchange=e=>{$('#geslo').type=e.target.checked?'text':'password'};
$('#lform').onsubmit=async e=>{e.preventDefault();const b=$('#lform button');b.disabled=true;msg('Odklepam …');
 try{let L;try{const r=await fetch('lock.json');if(!r.ok)throw 0;L=await r.json()}catch(x){ask('Za prvo odklepanje potrebuješ internet. Poskusi znova.');return}
  const p=$('#geslo').value.normalize('NFC').trim().toLowerCase().replace(/[\s_-]+/g,'-');
  const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveKey']);
  const kek=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:un(L.salt),iterations:L.iter},base,{name:'AES-GCM',length:256},false,['decrypt']);
  let raw;try{raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:un(L.iv)},kek,un(L.key))}catch(x){ask('Geslo ni pravilno. Poskusi znova.');return}
  const k=new Uint8Array(raw);try{await kv('readwrite',s=>s.put(k,'key'))}catch(x){}await tell({kljuc:k});await start()}
 catch(x){ask('Vsebine ni bilo mogoče naložiti. Preveri povezavo in poskusi znova. (Napaka: '+(x&&x.message||x)+')')}finally{b.disabled=false}};
let have=null;try{have=await kv('readonly',s=>s.get('key'))}catch(e){}
if(!have){ask('Vpiši geslo. Na tej napravi ga potrebuješ samo enkrat.');return}
await tell(have instanceof Uint8Array?{kljuc:have}:'osvezi');
try{await start()}catch(e){ask('Aplikacije ni bilo mogoče odpreti. Preveri povezavo ali znova vpiši geslo. (Napaka: '+(e&&e.message||e)+')')}
})();
