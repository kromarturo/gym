// Opens from the saved copy at once, whatever the signal, and looks for a newer one in the background.
const C="gym-v32",F=["./","index.html","manifest.webmanifest","apple-touch-icon.png","icon-512.png","barlow-condensed-latin-700-normal.woff2"];
const bare=u=>u.split(/[?#]/)[0],own=new Set(F.map(f=>new URL(f,self.registration.scope).href)),page=[...own].slice(0,2);
// Only a good answer from the app's own address is kept. Safari won't open a stored page that came through a redirect, so that mark is taken off.
async function get(u,cache){
  const r=await fetch(u,{cache,credentials:"same-origin"});
  if(!r.ok||!own.has(bare(r.url)))throw new Error(u);
  return r.redirected?new Response(await r.blob(),{status:r.status,statusText:r.statusText,headers:r.headers}):r;
}
const saved=async(c,u)=>await c.match(u)||(page.includes(u)?await c.match(page[0])||await c.match(page[1]):undefined);
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil((async()=>{
  const c=await caches.open(C);await Promise.all([...own].map(u=>get(u,"reload").then(r=>c.put(u,r)).catch(()=>{})));
  if(!await saved(c,page[0])){await caches.delete(C);throw new Error("no page")}
})())});
self.addEventListener("activate",e=>{e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==C&&k.startsWith("gym-"))await caches.delete(k);
  await self.clients.claim();
})())});
self.addEventListener("fetch",e=>{
  const q=e.request,u=bare(q.url);if(q.method!=="GET"||!u.startsWith(self.location.origin))return;
  if(!own.has(u)){// anything else kept beside the app: the internet first
    e.respondWith(fetch(q).then(r=>{if(r.ok&&!r.redirected){const x=r.clone();caches.open(C).then(c=>c.put(q,x))}return r}).catch(()=>caches.match(q,{ignoreSearch:true}).then(r=>r||Response.error())));return}
  e.respondWith((async()=>{
    const c=await caches.open(C),hit=await saved(c,u),net=get(u,"no-cache").then(async r=>{await c.put(u,r.clone());return r});
    if(!hit)return net.catch(()=>fetch(q));
    e.waitUntil(net.catch(()=>{}));return hit;
  })());
});
