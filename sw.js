const CACHE='rastem-v4.10',AI_CACHE='rastemAI-u2netp-ort1201-v1';
const FILES=['./','./index.html','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./bg-worker.js','./bg-licenses.txt'];
const runtime='https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.20.1/';
const assets={
 'ort.wasm.min.mjs':[runtime+'ort.wasm.min.mjs','text/javascript'],
 'ort-wasm-simd-threaded.mjs':[runtime+'ort-wasm-simd-threaded.mjs','text/javascript'],
 'ort-wasm-simd-threaded.wasm':[runtime+'ort-wasm-simd-threaded.wasm','application/wasm'],
 'model.onnx':['https://huggingface.co/skillsafe-ai/u2netp/resolve/main/u2netp.onnx','application/octet-stream']
};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('rastem-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
async function aiAsset(req,name){
 const c=await caches.open(AI_CACHE),hit=await c.match(req.url);if(hit)return hit;
 const [url,type]=assets[name],res=await fetch(url,{mode:'cors',credentials:'omit',cache:'no-cache',referrerPolicy:'no-referrer'});if(!res.ok)throw Error('AI component '+res.status);
 const body=await res.arrayBuffer();
 if(name==='model.onnx'){const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',body)),b=>b.toString(16).padStart(2,'0')).join('');if(sha!=='309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8')throw Error('Invalid model checksum');}
 const response=new Response(body,{headers:{'Content-Type':type,'Cache-Control':'no-store'}});
 try{await c.put(req.url,response.clone());}catch(e){console.warn('AI cache unavailable',e);}return response;
}
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 const root=new URL('./bg-runtime/',self.registration.scope).href;
 if(e.request.url.startsWith(root)){const name=e.request.url.slice(root.length);if(Object.prototype.hasOwnProperty.call(assets,name))e.respondWith(aiAsset(e.request,name).catch(()=>new Response('AI component unavailable',{status:503})));else e.respondWith(new Response('Not found',{status:404}));return;}
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html')));return;}
 e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
