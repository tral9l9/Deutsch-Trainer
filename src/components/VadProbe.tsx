import React,{useState,useRef,useEffect} from 'react';
const names=['sherpa-onnx-vad.js','sherpa-onnx-wasm-main-vad.js','sherpa-onnx-wasm-main-vad.wasm','sherpa-onnx-wasm-main-vad.data'];
export function VadProbe({recording}:{recording?:Blob}){
 const [status,S]=useState(''),[busy,B]=useState(false);
 const active=useRef<Worker|null>(null);
 const abort=useRef<AbortController|null>(null);
 useEffect(()=>()=>{abort.current?.abort();active.current?.terminate()},[]);
 async function run(){
 B(true);const ctl=new AbortController();abort.current=ctl;const urls:string[]=[];let timer:ReturnType<typeof setTimeout>|undefined;
 try{
 const cache=await caches.open('speech-lab-vad-v1.12.20'),base=new URL(import.meta.env.BASE_URL+'speech-models/vad/',location.origin);
 const get=async(n:string)=>{const u=new URL(n,base).href;const r=await cache.match(u)||await fetch(u,{signal:ctl.signal});if(!r.ok)throw Error('HTTP '+r.status+' '+n);return r};
 const manifest=await (await get('manifest.json')).json();
 for(const n of names){S('Проверка '+n);const b=await (await get(n)).blob();const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('');if(h!==manifest[n])throw Error('SHA-256 mismatch '+n);await cache.put(new URL(n,base).href,new Response(b));if(ctl.signal.aborted)throw Error('Cancelled');urls.push(URL.createObjectURL(new Blob([b],{type:n.endsWith('.js')?'text/javascript':n.endsWith('.wasm')?'application/wasm':'application/octet-stream'})))}
 await cache.put(new URL('manifest.json',base).href,new Response(JSON.stringify(manifest)));
 const ctx=new AudioContext();let a:AudioBuffer;try{a=await ctx.decodeAudioData(await recording!.arrayBuffer())}finally{await ctx.close()}
 const off=new OfflineAudioContext(1,Math.ceil(a.duration*16000),16000),src=off.createBufferSource();src.buffer=a;src.connect(off.destination);src.start();const speech=(await off.startRendering()).getChannelData(0);const samples=new Float32Array(speech.length+16000);samples.set(speech);
 const code=`onmessage=async({data:d})=>{try{const bytes=await(await fetch(d.paths[3])).arrayBuffer();self.Module={locateFile:p=>p.endsWith('.wasm')?d.paths[2]:d.paths[3],getPreloadedPackage:()=>bytes,onRuntimeInitialized:()=>{let vad;try{vad=createVad(Module);if(!vad.handle)throw Error('VAD init');const segments=[];const drain=()=>{while(!vad.isEmpty()){const s=vad.front();segments.push({startSeconds:s.start/16000,durationSeconds:s.samples.length/16000});vad.pop()}};for(let i=0;i<d.samples.length;i+=512){vad.acceptWaveform(d.samples.subarray(i,i+512));drain()}vad.flush();drain();postMessage({segments})}catch(e){postMessage({error:String(e)})}finally{if(vad?.handle)vad.free()}}};importScripts(d.paths[0],d.paths[1])}catch(e){postMessage({error:String(e)})}}`;
 if(ctl.signal.aborted)throw Error('Cancelled');const u=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));urls.push(u);const w=new Worker(u);active.current=w;
 const result=await new Promise((resolve,reject)=>{ctl.signal.addEventListener('abort',()=>reject(Error('Cancelled')),{once:true});timer=setTimeout(()=>reject(Error('VAD timeout')),90000);w.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data);w.onerror=e=>reject(Error(e.message));w.postMessage({paths:urls.slice(0,4),samples},[samples.buffer])});S(JSON.stringify(result,null,2));
 }catch(e){S(String(e))}finally{clearTimeout(timer);active.current?.terminate();active.current=null;urls.forEach(URL.revokeObjectURL);B(false)}
 }
 return <section><h3>Silero VAD</h3><button disabled={busy||!recording} onClick={run}>Найти речевые сегменты записи</button><button disabled={busy} onClick={async()=>{await caches.delete('speech-lab-vad-v1.12.20');S('Кэш удалён')}}>Удалить кэш VAD</button><pre>{status}</pre></section>
}
