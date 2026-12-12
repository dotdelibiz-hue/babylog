const CACHE='babylog-v17';
const FILES=['./','index.html','nc.js','ocr.js','manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// 通信できるときは常に最新版、オフラインや3秒以上かかるときだけ保存済みの版
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(new Promise(resolve=>{
    let done=false;const fallback=()=>caches.match(e.request,{ignoreSearch:true}).then(h=>h||caches.match('index.html'));
    const timer=setTimeout(()=>fallback().then(h=>{if(!done&&h){done=true;resolve(h)}}),3000);
    fetch(e.request,{cache:'no-store'}).then(res=>{
      if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(e.request,cp))}
      if(!done){done=true;clearTimeout(timer);resolve(res)}
    }).catch(()=>fallback().then(h=>{if(!done){done=true;clearTimeout(timer);resolve(h||Response.error())}}));
  }));
});
