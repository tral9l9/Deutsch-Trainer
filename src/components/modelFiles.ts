import {loading} from './PerformancePanel';
export async function modelFiles(folder:string, version:string, signal:AbortSignal){
 const stats=loading(folder);
 const cache=await caches.open(version);
 const base=new URL(import.meta.env.BASE_URL+'speech-models/'+folder+'/',location.origin);
 async function read(name:string){
   signal.throwIfAborted();
   const url=new URL(name,base).href;
   const hit=await cache.match(url);
   const response=hit||await fetch(url,{signal,cache:'no-store'});
   if(!response.ok)throw Error('HTTP '+response.status+' '+name);
   return {url,hit,blob:await response.blob()};
 }
 const manifest=await read('manifest.json');
 const hashes=JSON.parse(await manifest.blob.text());
 if(!manifest.hit)await cache.put(manifest.url,new Response(manifest.blob));
 const get=async(name:string)=>{
   const {url,hit,blob}=await read(name);
   signal.throwIfAborted();
   const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
   const hash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
   if(hash!==hashes[name]){
     await Promise.all([cache.delete(url),cache.delete(manifest.url)]);
     throw Error('Ошибка проверки '+name+'. Повторите загрузку с интернетом.');
   }
   signal.throwIfAborted();
   if(!hit)await cache.put(url,new Response(blob,{headers:{'x-lab-size':String(blob.size)}}));
   signal.throwIfAborted();
   stats.file(blob.size,!!hit);
   const type=name.endsWith('.js')||name.endsWith('.mjs')?'text/javascript':name.endsWith('.wasm')?'application/wasm':blob.type;
   return new File([blob],name,{type});
 };
 return Object.assign(get,{done:stats.done});
}
