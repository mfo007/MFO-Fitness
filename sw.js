const assets=["app.js", "icon-192.png", "icon-512.png", "index.html", "manifest.webmanifest", "routine.js", "store.js", "style.css"],version='41fdef99a197';
const prefix='pwa-'+self.registration.scope+'-',key=prefix+version;
self.onmessage=e=>{if(e.data==='activate')self.skipWaiting()};
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets.map(p=>new Request(new URL(p,self.registration.scope),{cache:'reload'})))));
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(key).then(async c=>await c.match(e.request.mode==='navigate'?'index.html':e.request,{ignoreSearch:true})||fetch(e.request)))
}
