const CACHE='basma-pwa-shell-v1';
const BASE=self.registration.scope;
const HOME=new URL('./',BASE).href;
const OFFLINE=new URL('offline.html',BASE).href;
const STATIC=['offline.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png'].map(p=>new URL(p,BASE).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll([HOME,...STATIC]);await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('basma-pwa-')&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
async function partialResponse(response,range){
 const m=/^bytes=(\d*)-(\d*)$/.exec(range||'');if(!m)return response;
 const data=await response.arrayBuffer(),size=data.byteLength;
 let start=m[1]?Number(m[1]):0,end=m[2]?Number(m[2]):size-1;
 if(!m[1]&&m[2]){const suffix=Number(m[2]);start=Math.max(0,size-suffix);end=size-1;}
 if(start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${size}`}});
 end=Math.min(end,size-1);const headers=new Headers(response.headers);headers.set('Accept-Ranges','bytes');headers.set('Content-Range',`bytes ${start}-${end}/${size}`);headers.set('Content-Length',String(end-start+1));
 return new Response(data.slice(start,end+1),{status:206,statusText:'Partial Content',headers});
}
self.addEventListener('fetch',event=>{
 const request=event.request;if(request.method!=='GET')return;
 const url=new URL(request.url);if(url.origin!==self.location.origin)return;
 if(request.mode==='navigate'){
  event.respondWith((async()=>{try{const response=await fetch(request);if(response.ok){const cache=await caches.open(CACHE);await cache.put(HOME,response.clone());}return response;}catch(_){return (await caches.match(HOME))||(await caches.match(OFFLINE))||Response.error();}})());return;
 }
 if(url.pathname.startsWith(new URL('audio/',BASE).pathname)){
  event.respondWith((async()=>{const cache=await caches.open(CACHE);const key=url.href;const range=request.headers.get('Range');let cached=await cache.match(key);
   if(range){if(!cached){try{const headers=new Headers(request.headers);headers.delete('Range');const full=await fetch(new Request(url.href,{method:'GET',headers,credentials:'same-origin',mode:'same-origin'}));if(full.ok&&full.status===200){await cache.put(key,full.clone());cached=full;}}catch(_){}}
    if(cached)return partialResponse(cached,range);return new Response(null,{status:503,statusText:'Audio unavailable offline'});
   }
   try{const response=await fetch(request);if(response.ok&&response.status===200)await cache.put(key,response.clone());return response;}catch(_){return cached||new Response(null,{status:503,statusText:'Audio unavailable offline'});}
  })());return;
 }
 if(STATIC.includes(url.href)){event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(url.href);if(cached)return cached;const response=await fetch(request);if(response.ok)await cache.put(url.href,response.clone());return response;})());}
});
