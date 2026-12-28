import {PerformancePanel} from './PerformancePanel';
import {AsrProbe} from './AsrProbe';
import {VadProbe} from './VadProbe';
import { SherpaProbe } from './SherpaProbe';
import { PronunciationProbe } from './PronunciationProbe';
import React,{useEffect,useRef,useState} from 'react';

export function SpeechLab(){
 const [engine,setEngine]=useState('');
 const [report,setReport]=useState<Record<string,unknown>>({});
 const [status,setStatus]=useState('Готов');
 const [url,setUrl]=useState('');
 const [recording,setRecording]=useState<Blob>();
 const recorder=useRef<MediaRecorder|null>(null);
 const stream=useRef<MediaStream|null>(null);
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const objectUrl=useRef('');
 const alive=useRef(true);
 const generation=useRef(0);
 function stop(){clearTimeout(timer.current);if(recorder.current?.state==='recording')recorder.current.stop();stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;}
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;stop();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current)}},[]);
 useEffect(()=>{
 const leave=()=>{generation.current++;stop();setEngine('');setStatus('Готов')};
 window.addEventListener('pagehide',leave);
 const hide=()=>{if(document.hidden)setEngine('')};
 document.addEventListener('visibilitychange',hide);
 return ()=>{window.removeEventListener('pagehide',leave);document.removeEventListener('visibilitychange',hide)};
 },[]);
 async function probe(){
 const simd=typeof WebAssembly!=='undefined'&&WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,22,1,20,0,253,12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,11]));
 const result:Record<string,unknown>={simd,secureContext:isSecureContext,online:navigator.onLine,isolated:crossOriginIsolated,wasm:typeof WebAssembly!=='undefined',worker:typeof Worker!=='undefined',indexedDB:typeof indexedDB!=='undefined',microphone:!!navigator.mediaDevices?.getUserMedia,audioWorklet:typeof AudioWorkletNode!=='undefined',mediaRecorder:typeof MediaRecorder!=='undefined'};
 try{result.storage=await navigator.storage.estimate();result.persisted=await navigator.storage.persisted();result.opfs=!!(await navigator.storage.getDirectory());}catch(e){result.storageError=String(e)}
 if(typeof MediaRecorder!=='undefined')result.formats=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'].filter(x=>MediaRecorder.isTypeSupported(x));
 if(alive.current)setReport(v=>({...v,...result}));
 }
 async function record(){
 const g=++generation.current;setStatus('Запрос микрофона');
 try{
 const s=await navigator.mediaDevices.getUserMedia({audio:true});
 if(!alive.current||g!==generation.current){s.getTracks().forEach(t=>t.stop());return}
 stream.current=s;
 const r=new MediaRecorder(s);recorder.current=r;const chunks:Blob[]=[];const start=performance.now();
 r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
 r.onstop=()=>{s.getTracks().forEach(t=>t.stop());if(!alive.current||g!==generation.current)return;clearTimeout(timer.current);stream.current=null;const b=new Blob(chunks,{type:r.mimeType});setRecording(b);if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current=URL.createObjectURL(b);setUrl(objectUrl.current);setReport(v=>({...v,recording:{bytes:b.size,mime:b.type,elapsedMs:Math.round(performance.now()-start)}}));setStatus('Запись завершена');};
 r.onerror=()=>{generation.current++;stop();if(alive.current)setStatus('Ошибка записи')};
 r.start();setStatus('Запись');timer.current=setTimeout(stop,30000);
 }catch(e){stop();if(alive.current)setStatus(String(e))}
 }
 return <section><h2>Speech Lab · 4.0</h2><p>Аудио обрабатывается на устройстве. Для первой загрузки моделей используйте Wi-Fi.</p><p>Для проверки микрофона запишите фразу до 10 секунд, затем выберите движок.</p><strong lang="de">Kannst du mir kurz helfen?</strong><p>Для синтеза речи запись не нужна.</p><button disabled={status==='Запись'||status==='Запрос микрофона'} onClick={record}>Записать (до 30 с)</button><button disabled={status!=='Запись'} onClick={stop}>Остановить</button><p role="status">{status}</p>{url&&<audio controls src={url}/>}<details><summary>Диагностика браузера</summary><button onClick={probe}>Проверить браузер</button><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(report,null,2)}</pre><button onClick={()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='speech-lab-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}}>Экспорт диагностики</button></details><PerformancePanel/><h3>Модели</h3><p>Whisper и Pronunciada выгружаются через 15 с простоя, голос через 30 с. При сворачивании обработка прерывается.</p><label>Активный движок <select value={engine} onChange={e=>setEngine(e.target.value)}><option value="">Без модели / выгрузить</option><option value="tts">Озвучить текст · TTS</option><option value="vad">Найти речь · VAD</option><option value="asr">Распознать речь · ASR</option><option value="pron">Произношение · Pronunciada</option></select></label>{engine==='tts'&&<SherpaProbe/>}{engine==='vad'&&<VadProbe recording={recording}/>} {engine==='asr'&&<AsrProbe recording={recording}/>} {engine==='pron'&&<PronunciationProbe recording={recording}/>}</section>
}
