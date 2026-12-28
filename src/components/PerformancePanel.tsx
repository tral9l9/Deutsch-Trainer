import React,{useEffect,useState} from 'react';

const events=new EventTarget();
let workers=0;
let cacheBytes:number|undefined;
const heap=()=> (performance as Performance & {memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize;
type Row={totalMs?:number,reused?:boolean,wasmBytes?:number,engine:string,event:string,time:string,heapBytes?:number,workers:number,loadMs?:number,initMs?:number,ms?:number,rtf?:number,hitBytes?:number,downloadBytes?:number};
const history:Row[]=[];
const key='speech-lab-metrics-v1';
try{const rows=JSON.parse(sessionStorage.getItem(key)||'[]');if(Array.isArray(rows))history.push(...rows.slice(0,60))}catch{}
const refresh=()=>events.dispatchEvent(new Event('change'));
function log(engine:string,event:string,metrics:Partial<Row>={}){
 history.unshift({engine,event,time:new Date().toISOString(),heapBytes:heap(),workers,...metrics});
 if(history.length>60)history.pop();
 try{sessionStorage.setItem(key,JSON.stringify(history))}catch{}
 refresh();
}
export function inference(engine:string,data:any){
 if(data.error){log(engine,'Ошибка');return}
 const {initMs,ms,scoreMs,rtf,totalMs,reused,wasmBytes}=data;
 log(engine,'Обработка',{totalMs,reused,wasmBytes,initMs,ms:ms??scoreMs,rtf});
}
export function trackWorker(engine:string,w:Worker){
 const stop=w.terminate.bind(w);
 workers++;
 log(engine,'Запуск');
 let closed=false;
 w.terminate=()=>{
   if(closed)return;
   closed=true;
   stop();workers--;
   log(engine,'Остановлен');
 };
 return w;
}
export function loading(engine:string){
 const start=performance.now();
 let hitBytes=0,downloadBytes=0;
 return {
   file(size:number,hit:boolean){if(hit)hitBytes+=size;else downloadBytes+=size},
   done(){cacheBytes=undefined;log(engine,'Файлы проверены',{loadMs:performance.now()-start,hitBytes,downloadBytes})}
 };
}
export function invalidate(){cacheBytes=undefined;refresh()}
async function measureCache(){
 let total=0;
 const base=new URL(import.meta.env.BASE_URL+'speech-models/',location.origin).href;
 for(const name of await caches.keys()){
   if(!name.startsWith('speech-lab-'))continue;
   const cache=await caches.open(name);
   for(const key of await cache.keys()){
     if(!key.url.startsWith(base))continue;
     const r=await cache.match(key);
     if(!r)continue;
     const size=r.headers.get('x-lab-size');
     total+=size?Number(size):(await r.blob()).size;
   }
 }
 cacheBytes=total;
 log('Lab','Замер');
}
const mib=(n?:number)=>n==null?'—':(n/1048576).toFixed(1)+' МиБ';
function save(){
 const json=JSON.stringify({version:1,cacheBytes,workers,history},null,2);
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
 a.download='speech-performance.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export function PerformancePanel(){
 const [,render]=useState(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(false);
 useEffect(()=>{const update=()=>render(x=>x+1);events.addEventListener('change',update);return()=>events.removeEventListener('change',update)},[]);
 return <details><summary>Монитор производительности · {workers} активных Worker</summary>
 <p>Память JavaScript страницы — {mib(heap())}. Кэш моделей — {mib(cacheBytes)}.</p>
 <p>Это не вся RAM телефона. Остановка Worker не гарантирует немедленного возврата памяти системе. Прочерк означает отсутствие замера.</p>
 <button disabled={busy} onClick={async()=>{setBusy(true);setError(false);try{await measureCache()}catch{setError(true)}finally{setBusy(false)}}}>{busy?'Измерение…':'Измерить кэш и память'}</button>
 {error&&<p>Кэш недоступен</p>}
 <button onClick={save}>Экспорт производительности</button>
 <p>RTF меньше 1 означает обработку быстрее длительности звука. В отчёте до 60 событий без аудио и текста.</p>
 {history.slice(0,8).map((r,i)=><p key={i}><b>{r.engine} · {r.event}</b> · JS {mib(r.heapBytes)}
 {r.loadMs!=null&&<><br/>Загрузка и проверка {Math.round(r.loadMs)} мс · из кэша {mib(r.hitBytes)} · получено {mib(r.downloadBytes)}</>}
 {r.totalMs!=null&&<><br/>До результата {Math.round(r.totalMs)} мс {r.reused?'· повторное использование':''}</>}
 {r.wasmBytes!=null&&<><br/>Линейная память WASM {mib(r.wasmBytes)}</>}
 {r.initMs!=null&&<><br/>Инициализация {Math.round(r.initMs)} мс</>}
 {r.ms!=null&&<><br/>Обработка {Math.round(r.ms)} мс · RTF {r.rtf?.toFixed(3)}</>}</p>)}
 </details>
}
