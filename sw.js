// CaliGen hors ligne : la page vient du réseau quand il répond vite, sinon de la copie gardée sur l'appareil.
// Les données (localStorage, IndexedDB) et les appels à Google ne passent pas par ce cache.
const CACHE='caligen-v1';
const FILES=['./','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('caligen-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

async function refresh(req,key){
  const res=await fetch(req,{cache:'no-cache'});
  if(res.ok&&!res.redirected)await (await caches.open(CACHE)).put(key,res.clone());
  return res;
}
async function page(e){
  const net=refresh(e.request.url,'./');
  e.waitUntil(net.catch(()=>{}));
  const kept=await caches.match('./');
  if(!kept)return net;
  const slow=new Promise(r=>setTimeout(()=>r(kept),3000));
  return Promise.race([net.then(r=>r.ok?r:kept).catch(()=>kept),slow]);
}
async function asset(e){
  const net=refresh(e.request,e.request);
  e.waitUntil(net.catch(()=>{}));
  return (await caches.match(e.request))||net;
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url),root=new URL('./',self.location).pathname;
  if(e.request.method!=='GET'||u.origin!==self.location.origin)return;
  if(e.request.mode==='navigate'){if(u.pathname===root||u.pathname===root+'index.html')e.respondWith(page(e));return;}
  if(FILES.includes(u.pathname.slice(root.length)))e.respondWith(asset(e));
});
