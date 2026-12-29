import {boundedZstd,readModernManifest,validateModernMeta} from './ankiModern';
import {encodeMedia,references,safeMediaName,MAX_MEDIA_FILE,MAX_MEDIA_TOTAL,type ImportMedia} from './importMedia';
import {unzipSync, strFromU8} from 'fflate';
import type {SqlJsStatic} from 'sql.js';
import {analyzeRows, MAX_ROWS, type Row} from './universalImport';
const MAX_ARCHIVE=32*1024*1024,MAX_DB=24*1024*1024;
function plain(s:string){return s.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<br\s*\/?>|<\/p>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g,x=>({'&nbsp;':' ','&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[x]||x)).trim();}
function json(s:unknown){if(typeof s!=='string')throw Error('Неподдерживаемая структура Anki');const x=JSON.parse(s);if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Некорректные данные Anki');return x as Record<string,any>;}
export function readAnki(name:string,bytes:Uint8Array,SQL:SqlJsStatic){
 if(bytes.length>MAX_ARCHIVE)throw Error('APKG больше 32 МиБ');
 const found=new Set<string>();let mediaCount=0;
 const zip=unzipSync(bytes,{filter:f=>{
  if(found.size>=10000||found.has(f.name)||f.name.length>200||/[\\/]/.test(f.name)||f.name==='..'||f.name==='__proto__')throw Error('Небезопасный архив Anki');
  found.add(f.name);if(/^\d+$/.test(f.name))mediaCount++;
  const extract=['collection.anki2','collection.anki21','collection.anki21b','meta','media'].includes(f.name);
  if(extract&&(f.originalSize>(f.name==='media'?1024*1024:f.name==='meta'?1024:MAX_DB)||f.size>MAX_DB))throw Error('Слишком большая база Anki');
  return extract;
 }});
 const modern=found.has('collection.anki21b');if(modern)validateModernMeta(zip.meta);
 const manifest=zip.media?(modern?readModernManifest(boundedZstd(zip.media,1024*1024)):json(strFromU8(zip.media))):{};
 const media:ImportMedia[]=[];let mediaBytes=0,decodedBytes=0;
 const mediaZip=unzipSync(bytes,{filter:f=>{
  if(!/^\d+$/.test(f.name)||!safeMediaName(manifest[f.name])||f.originalSize>MAX_MEDIA_FILE||mediaBytes+f.originalSize>MAX_MEDIA_TOTAL)return false;
  mediaBytes+=f.originalSize;return true;
 }});
 const mediaNames=new Set<string>();for(const [key,data] of Object.entries(mediaZip)){let raw:Uint8Array;try{raw=modern?boundedZstd(data,Math.min(MAX_MEDIA_FILE,MAX_MEDIA_TOTAL-decodedBytes)):data;}catch{continue;}decodedBytes+=raw.length;if(decodedBytes>MAX_MEDIA_TOTAL)continue;const m=encodeMedia(manifest[key],raw);if(m&&!mediaNames.has(m.name)){mediaNames.add(m.name);media.push(m);}}
 const data=modern?boundedZstd(zip['collection.anki21b'],MAX_DB):zip['collection.anki21']||zip['collection.anki2'];
 if(!data||data.length>MAX_DB||strFromU8(data.subarray(0,15))!=='SQLite format 3')throw Error('В архиве отсутствует совместимая база Anki');
 const db=new SQL.Database(data);
 try{
  db.run('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;');
  const required=new Set(['col','notes','cards']);for(const result of db.exec("SELECT name FROM sqlite_master WHERE type='table'"))for(const row of result.values)required.delete(String(row[0]));
  if(required.size)throw Error('Неподдерживаемая схема Anki');
  let models:Record<string,any>,decks:Record<string,any>;
  if(modern){
   const types=db.exec('SELECT CAST(id AS TEXT),name FROM notetypes LIMIT 10001')[0]?.values||[];
   const fields=db.exec('SELECT CAST(ntid AS TEXT),ord,name FROM fields ORDER BY ntid,ord LIMIT 100001')[0]?.values||[];
   const themes=db.exec('SELECT CAST(id AS TEXT),name FROM decks LIMIT 10001')[0]?.values||[];
   if(types.length>10000||fields.length>100000||themes.length>10000)throw Error('Слишком много типов заметок или колод Anki');
   models=Object.fromEntries(types.map(([id,name])=>[String(id),{name:String(name),flds:[]}]));
   for(const [id,ord,name] of fields){const m=models[String(id)];if(!m||Number(ord)!==m.flds.length)throw Error('Неподдерживаемые поля Anki');m.flds.push({name:String(name)});}
   decks=Object.fromEntries(themes.map(([id,name])=>[String(id),{name:String(name).replace(/\x1f/g,'::')}]));
  }else{
   const config=db.exec('SELECT models,decks FROM col LIMIT 1')[0]?.values[0];if(!config)throw Error('Нет описания колоды');
   models=json(config[0]);decks=json(config[1]);
  }
  const cardMap=new Map<string,{ids:string[];decks:string[]}>();
  const cards=db.exec('SELECT CAST(id AS TEXT),CAST(nid AS TEXT),CAST(did AS TEXT) FROM cards LIMIT 150001')[0]?.values||[];
  if(cards.length>150000)throw Error('Более 150 000 карточек Anki');
  for(const [id,nid,did] of cards){const item=cardMap.get(String(nid))||{ids:[],decks:[]};item.ids.push(String(id));const deck=decks[String(did)]?.name;if(typeof deck==='string'&&!item.decks.includes(deck))item.decks.push(deck);cardMap.set(String(nid),item);}
  const rows:Row[]=[];const stmt=db.prepare('SELECT CAST(id AS TEXT),guid,CAST(mid AS TEXT),tags,flds FROM notes LIMIT '+(MAX_ROWS+1));
  try{while(stmt.step()){
   const [id,guid,mid,tags,flds]=stmt.get();if(rows.length>=MAX_ROWS)throw Error('Более '+MAX_ROWS+' заметок Anki');
   if(typeof flds!=='string'||flds.length>65536)throw Error('Некорректное поле Anki');
   const model=models[String(mid)],values=flds.split('\x1f'),fields=model?.flds;if(!Array.isArray(fields)||fields.length!==values.length)throw Error('Неизвестная модель заметок Anki');
   const linked=cardMap.get(String(id));
   const row:Row={anki_note_id:String(id),anki_guid:String(guid),anki_model_id:String(mid),anki_card_ids:linked?.ids||[],anki_decks:linked?.decks||[],deck:linked?.decks[0]||'',tags:String(tags).trim().split(/\s+/).filter(Boolean),anki_original_fields:values,anki_field_names:[],anki_media_refs:[]};
   fields.forEach((f:any,i:number)=>{let key=String(f.name||'Поле '+(i+1));if(Object.hasOwn(row,key)||['__proto__','constructor','prototype'].includes(key))key='anki_field_'+i;(row.anki_field_names as string[]).push(key);const refs=references(values[i],key);(row.anki_media_refs as unknown[]).push(...refs);row[key]=plain(values[i])||refs.map(r=>'['+r.name+']').join(' ');});rows.push(row);
  }}finally{stmt.free();}
  return {...analyzeRows(name,'APKG',rows,{models,decks,mediaManifest:manifest,mediaCount,mediaImported:media.length,packageVersion:modern?3:1,warning:'История и сложные шаблоны Anki не переносятся; неподдерживаемые медиа пропущены.'}),media};
 }finally{db.close();}
}
