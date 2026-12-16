const scope=new URL(self.registration.scope),PREFIX='mofead-'+scope.pathname+'-',CACHE=PREFIX+'043G-detail-preview-1';
const CORE=['./','./index.html','./networking/','./manifest.webmanifest','./manifest-networking.webmanifest','./icons/icon.svg','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png','./assets/site-shell.css?v=043g','./assets/site-shell.js','./assets/living.css?v=043g','./assets/living-flow.js?v=043g','./assets/preview-search.json','./assets/analytics.js','./assets/namecard-viewer.js','./assets/namecards/horizontal.png','./assets/namecards/vertical.png','./assets/fonts/InterVariable-4.1.woff2','./assets/fonts/MofEAD-CJK-029.woff2'];
const absolute=p=>new URL(p,scope).href;
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(absolute)))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
const isNetworking=u.pathname===scope.pathname+'networking/'||u.pathname===scope.pathname+'networking/index.html';
if(r.mode==='navigate'&&(isNetworking||u.pathname===scope.pathname||u.pathname===scope.pathname+'index.html')){const key=absolute(isNetworking?'./networking/':'./index.html');e.respondWith(fetch(r).then(async v=>{if(v.ok){const c=await caches.open(CACHE);await c.put(key,v.clone())}return v}).catch(()=>caches.match(key)));return}
if(CORE.slice(2).some(p=>absolute(p)===u.href))e.respondWith(caches.match(r).then(v=>v||fetch(r)))});
