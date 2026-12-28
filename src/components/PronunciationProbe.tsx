// Experimental offline runner: user supplies a trusted, unpacked pronunciada 1.6.0 distribution.
// No remote imports or implicit model downloads.
import React,{useEffect,useRef,useState} from 'react';
export function PronunciationProbe({recording}:{recording?:Blob}){
 const [files,F]=useState<File[]>([]),[audio,A]=useState<File>(),[target,T]=useState<File>(),[result,R]=useState(''),[busy,B]=useState(false);
 const alive=useRef(true);
 const abort=useRef<AbortController|null>(null);
 const worker=useRef<Worker|null>(null);
 const [loading,L]=useState(false);
 async function load(){
 const ctl=new AbortController();abort.current=ctl;L(true);R('Загрузка проверенных файлов');
 try{
 const base=new URL(import.meta.env.BASE_URL+'speech-models/pronunciada/',location.origin);
 const cache=await caches.open('speech-lab-pronunciada-1.6.0');
 const get=async(n:string)=>{const u=new URL(n,base).href;const hit=await cache.match(u);if(hit)return hit;const res=await fetch(u,{cache:'no-store',signal:ctl.signal});if(!res.ok)throw Error('HTTP '+res.status+' '+n);return res};
 const manifest=await (await get('manifest.json')).json();
 const list:File[]=[];
 for(const n of ['index.mjs','pronunciada-module.mjs','pronunciada-module.wasm','model.onnx','pronunciada-de.bin','target.json']){
 R('Загрузка / проверка '+n);const b=await (await get(n)).blob();const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('');if(hash!==manifest[n])throw Error('SHA-256 mismatch '+n);
 await cache.put(new URL(n,base).href,new Response(b));list.push(new File([b],n,{type:n.endsWith('.mjs')?'text/javascript':n.endsWith('.wasm')?'application/wasm':b.type}));
 }
 await cache.put(new URL('manifest.json',base).href,new Response(JSON.stringify(manifest)));F(list.filter(f=>f.name!=='target.json'));T(list.find(f=>f.name==='target.json'));R('Готово. Произнесите: Kannst du mir kurz helfen?');
 }catch(e){R(String(e))}finally{L(false)}
 }
 const urls=useRef<string[]>([]);
 function cleanup(){worker.current?.terminate();worker.current=null;urls.current.forEach(u=>URL.revokeObjectURL(u));urls.current=[]}
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;abort.current?.abort();cleanup()}},[]);
 async function run(){
 B(true);R('Подготовка локальных файлов');
 try{
 const get=(name:string)=>{const f=files.find(x=>x.name===name);if(!f)throw Error('Нет файла '+name);return f};
 const module=await get('index.mjs').text();
 const runtime=URL.createObjectURL(get('pronunciada-module.mjs'));urls.current.push(runtime);
 const wasm=URL.createObjectURL(get('pronunciada-module.wasm'));urls.current.push(wasm);
 const entry=URL.createObjectURL(new Blob([module.replace(/(['"])\.\/pronunciada-module\.mjs\1/g,JSON.stringify(runtime))],{type:'text/javascript'}));urls.current.push(entry);
 const model=await get('model.onnx').arrayBuffer(),bundle=await get('pronunciada-de.bin').arrayBuffer();
 if(!alive.current){cleanup();return}const expected=JSON.parse(await target!.text());
 const context=new AudioContext();let decoded:AudioBuffer;
 try{decoded=await context.decodeAudioData(await (audio||recording)!.arrayBuffer())}finally{await context.close()}
 if(decoded.duration>15)throw Error('Для первого теста используйте запись до 15 секунд');
 const offline=new OfflineAudioContext(1,Math.ceil(decoded.duration*16000),16000);const source=offline.createBufferSource();source.buffer=decoded;source.connect(offline.destination);source.start();const samples=(await offline.startRendering()).getChannelData(0);
 const script=URL.createObjectURL(new Blob([`self.onmessage=async({data:d})=>{let scorer;try{const api=await import(d.entry);const t=performance.now();scorer=await api.createScorer({lang:'de',model:d.model,bundle:d.bundle,locateFile:()=>d.wasm});const initMs=performance.now()-t;const a=performance.now();const result=scorer.score(d.samples,d.expected);const scoreMs=performance.now()-a;self.postMessage({initMs,scoreMs,rtf:scoreMs/(d.samples.length/16),result})}catch(e){self.postMessage({error:String(e)})}finally{scorer?.free()}}`],{type:'text/javascript'}));urls.current.push(script);
 if(!alive.current){cleanup();return}const w=new Worker(script,{type:'module'});worker.current=w;
 w.onmessage=e=>{R(JSON.stringify(e.data,null,2));cleanup();B(false)};
 w.onerror=e=>{R(e.message||'Ошибка Worker');cleanup();B(false)};
 w.postMessage({entry,wasm,model,bundle,samples,expected},[model,bundle,samples.buffer]);
 }catch(e){R(String(e));cleanup();B(false)}
 }
 return <section><h3>Pronunciada · локальный эксперимент</h3><p>Только доверенные файлы версии 1.6.0: index.mjs, pronunciada-module.mjs, pronunciada-module.wasm, model.onnx, pronunciada-de.bin. Выберите запись до 15 секунд и JSON фонем из Python. Результат экспериментальный.</p><button disabled={busy||loading} onClick={load}>Загрузить Pronunciada и тестовую фразу</button><button disabled={busy||loading} onClick={async()=>{await caches.delete('speech-lab-pronunciada-1.6.0');F([]);T(undefined);R('Кэш удалён')}}>Удалить кэш</button><label>Файлы движка и модели<input type="file" multiple disabled={busy} onChange={e=>F(Array.from(e.target.files||[]))}/></label><p>{recording?'Доступна запись из Speech Lab (или выберите другой файл).':'Сделайте запись выше или выберите файл.'}</p><label>Запись<input type="file" accept="audio/*" disabled={busy} onChange={e=>A(e.target.files?.[0])}/></label><label>Фонетическая цель JSON<input type="file" accept=".json" disabled={busy} onChange={e=>T(e.target.files?.[0])}/></label><button disabled={busy||loading||(!audio&&!recording)||!target||files.length<5} onClick={run}>Запустить локальную оценку</button><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{result}</pre></section>
}
