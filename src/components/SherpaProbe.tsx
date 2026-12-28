import React,{useEffect,useRef,useState} from 'react';

const phrase='Kannst du mir kurz helfen?';
const names=['sherpa-onnx-tts.js','sherpa-onnx-wasm-main-tts.js','sherpa-onnx-wasm-main-tts.wasm','sherpa-onnx-wasm-main-tts.data'];
export function SherpaProbe(){
 const [files,F]=useState<File[]>([]),[text,T]=useState(phrase),[status,S]=useState('Выберите файлы'),[audio,A]=useState(''),[busy,B]=useState(false),[ready,Q]=useState(false);
 const worker=useRef<Worker|null>(null),urls=useRef<string[]>([]),audioUrl=useRef(''),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const controller=useRef<AbortController|null>(null);
 function close(){controller.current?.abort();clearTimeout(timer.current);worker.current?.terminate();worker.current=null;urls.current.forEach(URL.revokeObjectURL);urls.current=[];Q(false);B(false)}
 useEffect(()=>()=>{controller.current?.abort();clearTimeout(timer.current);worker.current?.terminate();urls.current.forEach(URL.revokeObjectURL);if(audioUrl.current)URL.revokeObjectURL(audioUrl.current)},[]);
 function fail(e:string){close();S(e)}
 async function start(){
 close();const ctl=new AbortController();controller.current=ctl;B(true);S('Инициализация WASM');
 try{
 const cache=await caches.open('speech-lab-thorsten-v1.12.20');
 const base=new URL(import.meta.env.BASE_URL+'speech-models/thorsten/',location.origin);
 const manifestUrl=new URL('manifest.json',base).href;
 const get=async(url:string)=>{const hit=await cache.match(url);if(hit)return hit;const response=await fetch(url,{cache:'no-store',signal:ctl.signal});if(!response.ok)throw Error('HTTP '+response.status+' '+url);return response};
 const manual=names.every(n=>files.some(f=>f.name===n));
 const manifest=manual?null:await (await get(manifestUrl)).json();
 const paths:string[]=[];
 for(const n of names){
 S('Загрузка / проверка '+n);
 const url=new URL(n,base).href;
 const response=manual?null:await get(url);
 const f=manual?files.find(x=>x.name===n)!:await response!.blob();
 if(!manual){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('');if(hash!==manifest[n])throw Error('SHA-256 mismatch '+n);await cache.put(url,new Response(f));}
 if(ctl.signal.aborted)throw Error('Cancelled');const u=URL.createObjectURL(new Blob([f],{type:n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream'}));urls.current.push(u);paths.push(u);
 }
 if(!manual)await cache.put(manifestUrl,new Response(JSON.stringify(manifest)));
 const script=URL.createObjectURL(new Blob([`
 let tts; self.onmessage=async({data:d})=>{try{
 if(d.type==='init'){
 const start=performance.now();const data=await (await fetch(d.paths[3])).arrayBuffer();
 self.Module={locateFile:p=>p.endsWith('.wasm')?d.paths[2]:p.endsWith('.data')?d.paths[3]:p,getPreloadedPackage:()=>data,onAbort:e=>self.postMessage({error:String(e)}),onRuntimeInitialized:()=>{try{tts=createOfflineTts(Module,{offlineTtsModelConfig:{offlineTtsVitsModelConfig:{model:'/de_DE-thorsten_emotional-medium.onnx',tokens:'/tokens.txt',dataDir:'/espeak-ng-data',noiseScale:0.667,noiseScaleW:0.8,lengthScale:1},numThreads:1,debug:0,provider:'cpu'},maxNumSentences:1});self.postMessage({ready:true,initMs:performance.now()-start})}catch(e){self.postMessage({error:String(e)})}}};
 importScripts(d.paths[0],d.paths[1]);
 }else{
 const start=performance.now();const a=tts.generate({text:d.text,sid:0,speed:1});const ms=performance.now()-start;
 const samples=Float32Array.from(a.samples);if(!samples.length||!samples.every(Number.isFinite)||!samples.some(x=>Math.abs(x)>0.001))throw Error('Invalid audio');
 self.postMessage({samples,sampleRate:a.sampleRate,ms,rtf:ms*a.sampleRate/(1000*samples.length)},[samples.buffer]);
 }
 }catch(e){self.postMessage({error:String(e)})}};
 `],{type:'text/javascript'}));urls.current.push(script);
 if(ctl.signal.aborted){URL.revokeObjectURL(script);throw Error('Cancelled')}const w=new Worker(script);worker.current=w;
 w.onerror=e=>fail(e.message||'Ошибка Worker');
 w.onmessage=({data:d})=>{clearTimeout(timer.current);B(false);if(d.error){fail(d.error);return}if(d.ready){Q(true);S('Готово: '+Math.round(d.initMs)+' мс');return}
 const b=new ArrayBuffer(44+d.samples.length*2),v=new DataView(b);v.setUint32(0,0x46464952,true);v.setUint32(4,b.byteLength-8,true);v.setUint32(8,0x45564157,true);v.setUint32(12,0x20746d66,true);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,d.sampleRate,true);v.setUint32(28,d.sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);v.setUint32(36,0x61746164,true);v.setUint32(40,b.byteLength-44,true);for(let i=0;i<d.samples.length;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,d.samples[i]))*32767,true);
 if(audioUrl.current)URL.revokeObjectURL(audioUrl.current);audioUrl.current=URL.createObjectURL(new Blob([b],{type:'audio/wav'}));A(audioUrl.current);S(JSON.stringify({ms:d.ms,rtf:d.rtf,sampleRate:d.sampleRate,online:navigator.onLine}));
 };
 timer.current=setTimeout(()=>fail('Тайм-аут инициализации'),120000);w.postMessage({type:'init',paths});
 }catch(e){fail(String(e))}
 }
 return <section><h3>Sherpa TTS · Thorsten</h3><p>Экспериментальный запуск доверенных файлов официального архива v1.12.20. Не загружайте неизвестный JavaScript.</p><a href="https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.20/sherpa-onnx-wasm-simd-1.12.20-vits-piper-de_DE-thorsten_emotional-medium.tar.bz2">Архив модели (79 МиБ)</a><input type="file" multiple disabled={busy||ready} onChange={e=>F(Array.from(e.target.files||[]))}/><p>{names.join(', ')}</p><button disabled={busy||ready} onClick={start}>Загрузить движок</button><textarea value={text} maxLength={300} onChange={e=>T(e.target.value)}/><button disabled={!ready||busy||!text.trim()} onClick={()=>{B(true);timer.current=setTimeout(()=>fail('Тайм-аут синтеза'),120000);worker.current?.postMessage({type:'generate',text})}}>Синтезировать</button><button disabled={busy} onClick={close}>Выгрузить модель</button><button disabled={busy||ready} onClick={async()=>{await caches.delete('speech-lab-thorsten-v1.12.20');S('Кэш модели удалён')}}>Удалить кэш модели</button><p role="status">{status}</p>{audio&&<audio controls src={audio}/>}</section>
}
