/* U2-Net-p (Apache-2.0); ONNX Runtime Web 1.20.1 (MIT) */
import * as ort from './bg-runtime/ort.wasm.min.mjs';
const root=new URL('./bg-runtime/',self.location.href).href;
ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths=root;
let session;
self.onmessage=async({data})=>{try{
 if(!session){self.postMessage({progress:'Загрузка модели…'});
 const r=await fetch(root+'model.onnx');if(!r.ok)throw Error('Модель недоступна');
 const bytes=await r.arrayBuffer();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!=='309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8')throw Error('Проверка модели не пройдена');
 self.postMessage({progress:'Подготовка модели…'});
 session=await ort.InferenceSession.create(bytes,{executionProviders:['wasm']});}
 const s=session;
 if(data.kind==='prepare'){self.postMessage({ready:true});return;}
 const N=320*320;
 if(data.kind!=='mask'||data.rgb?.length!==N*4)throw Error('Неверные данные');
 self.postMessage({progress:'Вырезаю вещь…'});
 const input=new Float32Array(3*N),means=[.485,.456,.406],std=[.229,.224,.225];let max=1;
 for(let i=0;i<N;i++)for(let c=0;c<3;c++)max=Math.max(max,data.rgb[i*4+c]);
 for(let i=0;i<N;i++)for(let c=0;c<3;c++)input[c*N+i]=(data.rgb[i*4+c]/max-means[c])/std[c];
 const outputs=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',input,[1,3,320,320])});
 const mask=outputs[s.outputNames[0]]?.data;
 if(!mask||mask.length!==N)throw Error('Неверная маска');
 let lo=Infinity,hi=-Infinity;for(const x of mask){if(!Number.isFinite(x))throw Error('Неверная маска');lo=Math.min(lo,x);hi=Math.max(hi,x);}
 if(hi-lo<.001)throw Error('Предмет не выделен');
 const alpha=new Uint8ClampedArray(N);for(let i=0;i<N;i++)alpha[i]=255*(mask[i]-lo)/(hi-lo);
 for(const t of Object.values(outputs))t.dispose?.();
 self.postMessage({alpha},[alpha.buffer]);
}catch(e){self.postMessage({error:String(e?.message||e)});}};
