import {trackWorker,inference,invalidate} from './PerformancePanel';
import {modelFiles} from './modelFiles';
import React,{useEffect,useRef,useState} from 'react';

const phrase='Kannst du mir kurz helfen?';
const names=['sherpa-onnx-tts.js','sherpa-onnx-wasm-main-tts.js','sherpa-onnx-wasm-main-tts.wasm','sherpa-onnx-wasm-main-tts.data'];
export function SherpaProbe(){
 const [text,T]=useState(phrase),[status,S]=useState(''),[audio,A]=useState(''),[busy,B]=useState(false),[ready,Q]=useState(false);
 const worker=useRef<Worker|null>(null),urls=useRef<string[]>([]),audioUrl=useRef(''),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const controller=useRef<AbortController|null>(null);
 const startMs=useRef(0);
 function close(){controller.current?.abort();clearTimeout(timer.current);worker.current?.terminate();worker.current=null;urls.current.forEach(URL.revokeObjectURL);urls.current=[];Q(false);B(false)}
 useEffect(()=>()=>{controller.current?.abort();clearTimeout(timer.current);worker.current?.terminate();urls.current.forEach(URL.revokeObjectURL);if(audioUrl.current)URL.revokeObjectURL(audioUrl.current)},[]);
 function fail(e:string){close();S(e)}
 async function start(){startMs.current=performance.now();
 close();const ctl=new AbortController();controller.current=ctl;B(true);S('Инициализация WASM');
 try{
 const get=await modelFiles('thorsten','speech-lab-thorsten-v1.12.20',ctl.signal);
 const paths:string[]=[];
 for(const n of names){
 S('Загрузка / проверка '+n);
 const url=URL.createObjectURL(await get(n));urls.current.push(url);paths.push(url);
 }
 get.done();
 const script=URL.createObjectURL(new Blob([`
 let tts; self.onmessage=async({data:d})=>{try{
 if(d.type==='init'){
 const start=performance.now();let data=await (await fetch(d.paths[3])).arrayBuffer();
 self.Module={locateFile:p=>p.endsWith('.wasm')?d.paths[2]:p.endsWith('.data')?d.paths[3]:p,getPreloadedPackage:()=>{const bytes=data;data=null;return bytes},onAbort:e=>self.postMessage({error:String(e)}),onRuntimeInitialized:()=>{try{tts=createOfflineTts(Module,{offlineTtsModelConfig:{offlineTtsVitsModelConfig:{model:'/de_DE-thorsten_emotional-medium.onnx',tokens:'/tokens.txt',dataDir:'/espeak-ng-data',noiseScale:0.667,noiseScaleW:0.8,lengthScale:1},numThreads:1,debug:0,provider:'cpu'},maxNumSentences:1});self.postMessage({ready:true,initMs:performance.now()-start})}catch(e){self.postMessage({error:String(e)})}}};
 importScripts(d.paths[0],d.paths[1]);
 }else{
 const start=performance.now();const a=tts.generate({text:d.text,sid:0,speed:1});const ms=performance.now()-start;
 const samples=Float32Array.from(a.samples);if(!samples.length||!samples.every(Number.isFinite)||!samples.some(x=>Math.abs(x)>0.001))throw Error('Invalid audio');
 self.postMessage({samples,sampleRate:a.sampleRate,ms,rtf:ms*a.sampleRate/(1000*samples.length)},[samples.buffer]);
 }
 }catch(e){self.postMessage({error:String(e)})}};
 `],{type:'text/javascript'}));urls.current.push(script);
 if(ctl.signal.aborted){URL.revokeObjectURL(script);throw Error('Cancelled')}const w=trackWorker('TTS',new Worker(script));worker.current=w;
 w.onerror=e=>fail(e.message||'Ошибка Worker');
 w.onmessage=({data:d})=>{clearTimeout(timer.current);B(false);if(d.error){fail(d.error);return}d.totalMs=performance.now()-startMs.current;
 inference('TTS',d);
 timer.current=setTimeout(()=>{close();S('Голос выгружен после 30 с простоя')},30000);
 if(d.ready){Q(true);S('Готово: '+Math.round(d.initMs)+' мс');return}
 const b=new ArrayBuffer(44+d.samples.length*2),v=new DataView(b);v.setUint32(0,0x46464952,true);v.setUint32(4,b.byteLength-8,true);v.setUint32(8,0x45564157,true);v.setUint32(12,0x20746d66,true);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,d.sampleRate,true);v.setUint32(28,d.sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);v.setUint32(36,0x61746164,true);v.setUint32(40,b.byteLength-44,true);for(let i=0;i<d.samples.length;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,d.samples[i]))*32767,true);
 if(audioUrl.current)URL.revokeObjectURL(audioUrl.current);audioUrl.current=URL.createObjectURL(new Blob([b],{type:'audio/wav'}));A(audioUrl.current);S(JSON.stringify({ms:d.ms,rtf:d.rtf,sampleRate:d.sampleRate,online:navigator.onLine}));
 };
 timer.current=setTimeout(()=>fail('Тайм-аут инициализации'),120000);w.postMessage({type:'init',paths});
 }catch(e){fail(String(e))}
 }
 return <section><h3>Sherpa TTS · Thorsten</h3><p>Загрузите голос, затем нажмите «Синтезировать».</p><button disabled={busy||ready} onClick={start}>Загрузить движок</button><textarea value={text} maxLength={300} onChange={e=>T(e.target.value)}/><button disabled={!ready||busy||!text.trim()} onClick={()=>{clearTimeout(timer.current);startMs.current=performance.now();B(true);timer.current=setTimeout(()=>fail('Тайм-аут синтеза'),120000);worker.current?.postMessage({type:'generate',text})}}>Синтезировать</button><button disabled={busy} onClick={close}>Выгрузить модель</button><button disabled={busy||ready} onClick={async()=>{await caches.delete('speech-lab-thorsten-v1.12.20');invalidate();S('Кэш модели удалён')}}>Удалить кэш модели</button><p role="status">{status}</p>{audio&&<audio controls src={audio}/>}</section>
}
