import {trackWorker,inference,invalidate} from './PerformancePanel';
import {modelFiles} from './modelFiles';
import React,{useEffect,useRef,useState} from 'react';
const names=['sherpa-onnx-asr.js','sherpa-onnx-wasm-main-vad-asr.js','sherpa-onnx-wasm-main-vad-asr.wasm','encoder.onnx','decoder.onnx','tokens.txt'];
const cacheName='speech-lab-asr-de-v1.12.20';
export function AsrProbe({recording}:{recording?:Blob}){
 const [status,S]=useState(''),[busy,B]=useState(false);
 const active=useRef<Worker|null>(null),abort=useRef<AbortController|null>(null);
 useEffect(()=>()=>{abort.current?.abort();active.current?.terminate()},[]);
 async function run(){
 if(!recording)return;B(true);const urls:string[]=[];const controller=new AbortController();abort.current=controller;let timer:ReturnType<typeof setTimeout>|undefined;
 try{
 const ctx=new AudioContext();let a:AudioBuffer;try{a=await ctx.decodeAudioData(await recording.arrayBuffer())}finally{await ctx.close()}
 if(a.duration>15)throw Error('Для ASR максимум 15 секунд');
 const get=await modelFiles('asr','speech-lab-asr-de-v1.12.20',controller.signal);
 for(const n of names){S('Загрузка / проверка '+n);urls.push(URL.createObjectURL(await get(n)))}
 get.done();
 const off=new OfflineAudioContext(1,Math.ceil(a.duration*16000),16000),src=off.createBufferSource();src.buffer=a;src.connect(off.destination);src.start();const samples=(await off.startRendering()).getChannelData(0);
 const code=`onmessage=async({data:d})=>{try{self.Module={locateFile:()=>d.paths[2],onAbort:e=>postMessage({error:String(e)}),onRuntimeInitialized:async()=>{let r,s;try{const fs=Module.FS||(typeof FS!=='undefined'?FS:null);if(!fs)throw Error('FS unavailable');for(const [i,n] of ['encoder.onnx','decoder.onnx','tokens.txt'].entries()){const bytes=new Uint8Array(await(await fetch(d.paths[i+3])).arrayBuffer());fs.writeFile('/de-'+n,bytes,{canOwn:true})}const t=performance.now();r=new OfflineRecognizer({modelConfig:{tokens:'/de-tokens.txt',numThreads:1,provider:'cpu',debug:0,whisper:{encoder:'/de-encoder.onnx',decoder:'/de-decoder.onnx',language:'de',task:'transcribe'}}},Module);if(!r.handle)throw Error('ASR init');const initMs=performance.now()-t;s=r.createStream();s.acceptWaveform(16000,d.samples);const start=performance.now();r.decode(s);const result=r.getResult(s);const ms=performance.now()-start;postMessage({text:result.text,initMs,ms,rtf:ms/(d.samples.length/16)})}catch(e){postMessage({error:String(e)})}finally{s?.free();if(r?.handle)r.free()}}};importScripts(d.paths[0]);const glue=await(await fetch(d.paths[1])).text();const marker='var moduleOverrides=Object.assign({},Module);';const offset=glue.indexOf(marker);if(offset<0||!glue.slice(0,offset).includes('whisper-encoder.onnx'))throw Error('Unknown ASR runtime');const url=URL.createObjectURL(new Blob([glue.slice(offset)],{type:'text/javascript'}));try{importScripts(url)}finally{URL.revokeObjectURL(url)}}catch(e){postMessage({error:String(e)})}}`;
 if(controller.signal.aborted)throw Error('Cancelled');const u=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));urls.push(u);const w=trackWorker('ASR',new Worker(u));active.current=w;S('Распознавание…');
 const result=await new Promise((resolve,reject)=>{timer=setTimeout(()=>reject(Error('ASR timeout')),180000);controller.signal.addEventListener('abort',()=>reject(Error('Cancelled')),{once:true});w.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data);w.onerror=e=>reject(Error(e.message));w.postMessage({paths:urls.slice(0,6),samples},[samples.buffer])});inference('ASR',result);S(JSON.stringify(result,null,2));
 }catch(e){S(String(e))}finally{clearTimeout(timer);active.current?.terminate();active.current=null;urls.forEach(URL.revokeObjectURL);B(false)}
 }
 return <section><h3>Whisper Tiny · Deutsch</h3><p>Локальная транскрипция, не оценка произношения.</p><button disabled={busy||!recording} onClick={run}>Распознать запись</button><button disabled={!busy} onClick={()=>abort.current?.abort()}>Отмена</button><button disabled={busy} onClick={async()=>{await caches.delete(cacheName);invalidate();S('Кэш удалён')}}>Удалить кэш ASR</button><pre style={{whiteSpace:'pre-wrap'}}>{status}</pre></section>
}
