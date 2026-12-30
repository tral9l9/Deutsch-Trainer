import Dexie from 'dexie';
import {ask} from './aiRouter';
export type Help={de?:string;ru?:string;analysis?:string;source?:string;questions?:Record<string,string>};
const db=new Dexie('fluency-card-help-v1');db.version(1).stores({help:'id,base'});
const table=db.table<{id:string;base:string;value:Help},string>('help');
export const helpId=(base:string,scope:string,id:string,de:string,ru:string)=>JSON.stringify([base,scope,id,de,ru]);
export async function readHelp(id:string):Promise<Help>{return (await table.get(id))?.value||{}}
export async function saveHelp(id:string,patch:Help){return db.transaction('rw',table,async()=>{const old=await readHelp(id);const value={...old,...patch,questions:{...old.questions,...patch.questions}};await table.put({id,base:JSON.parse(id)[0],value});return value})}
export async function exportHelp(base:string){return (await table.where('base').equals(base).toArray()).map(({id,value})=>({id,value}))}
export function validateHelp(raw:unknown):{id:string;value:Help}[]{if(raw===undefined)return [];if(!Array.isArray(raw))throw Error('Некорректные пояснения');return raw.map(row=>{if(typeof row?.id!=='string'||!row.value||typeof row.value!=='object')throw Error('Некорректное пояснение');const key=JSON.parse(row.id);if(!Array.isArray(key)||key.length!==5||!key.every((x:unknown)=>typeof x==='string'))throw Error('Некорректный ключ пояснения');const value:Help={};for(const k of ['de','ru','analysis','source'] as const)if(typeof row.value[k]==='string')value[k]=row.value[k];if(row.value.questions&&typeof row.value.questions==='object')value.questions=Object.fromEntries(Object.entries(row.value.questions).filter(([,v])=>typeof v==='string')) as Record<string,string>;return {id:row.id,value}})}
export async function restoreHelp(base:string,rows:ReturnType<typeof validateHelp>){await db.transaction('rw',table,async()=>{await table.where('base').equals(base).delete();await table.bulkPut(rows.filter(r=>JSON.parse(r.id)[0]===base).map(r=>({...r,base})))})}
const pending=new Map<string,Promise<Help>>();
export function getHelp(id:string,type:'de'|'ru'|'analysis'|'question',de:string,ru:string,explanation:string,question=''):Promise<Help>{
 const q=question.trim(),key=JSON.stringify([id,type,q]);const existing=pending.get(key);if(existing)return existing;
 const task=(async()=>{const old=await readHelp(id);if(type==='question'?Object.hasOwn(old.questions||{},q):old[type])return old;
 if(type==='de'&&/^[\p{L}-]+$/u.test(de)){try{const url='https://de.wiktionary.org/w/api.php?'+new URLSearchParams({action:'parse',page:de,prop:'wikitext',format:'json',origin:'*'});const r=await fetch(url,{signal:AbortSignal.timeout(5000)});if(r.ok){const j=await r.json();const w=String(j.parse?.wikitext?.['*']||'');const section=w.split(/\{\{Bedeutungen\}\}/)[1]?.split(/\n\{\{/)[0];const line=section?.match(/^:\[1\]\s*(.+)$/m)?.[1]?.replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g,'$2').replace(/''+/g,'').trim();if(line&&!/[{}<>]/.test(line))return saveHelp(id,{de:line,source:'Wiktionary · CC BY-SA 4.0 · https://de.wiktionary.org/wiki/'+encodeURIComponent(de)})}}catch{}}
 const instruction=type==='de'?'Gib genau eine kurze deutsche Bedeutung oder ein Beispiel, ohne Übersetzung.':type==='ru'?'Переведи только пояснение на русский.':'Объясни по-русски значение, грамматику и отделяемые приставки, если применимо. Ответь на вопрос пользователя, если он задан.';
 const answer=(await ask([{role:'system',content:instruction},{role:'user',content:JSON.stringify({de,ru,explanation,question:q,previous:old.analysis})}])).trim();if(!answer)throw Error('Пустой ответ');
 return saveHelp(id,type==='question'?{questions:{[q]:answer}}:type==='de'?{de:answer,source:'ИИ'}:{[type]:answer});
 })();pending.set(key,task);void task.finally(()=>pending.delete(key)).catch(()=>{});return task;
}
