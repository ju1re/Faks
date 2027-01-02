/* Moje naložbe: aplikacija se odpre tudi brez povezave. */
const C='mn-shell-1',B=new URL('./',self.location).href,F=['index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('mn-shell-')&&k!==C)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||!r.url.startsWith(B))return;const p=r.url.split(/[?#]/)[0].slice(B.length)||'index.html';if(!F.includes(p))return;
 e.respondWith((async()=>{const c=await caches.open(C);try{const n=await fetch(r,{cache:'no-cache',signal:AbortSignal.timeout(5000)});if(n.ok)await c.put(B+p,n.clone());return n}catch(x){return(await c.match(B+p))||Response.error()}})())});
