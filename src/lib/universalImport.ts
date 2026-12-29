import {validateMedia,type ImportMedia} from './importMedia';
import type {Phrase} from './parser';
import {validateModule, moduleCards, type StudyModule} from './structuredImport';

export const MAX_TEXT_BYTES=12*1024*1024, MAX_ROWS=30000, MAX_FIELDS=128;
export type Row=Record<string,unknown>;
export type Role='de'|'ru'|'rule'|'forms'|'verb'|'exampleDe'|'exampleRu'|'topic'|'id'|'info'|'meta'|'hidden'|'discard';
export type Mapping=Record<string,Role>;
export type ImportDocument={format:'CSV'|'TSV'|'TXT'|'JSON'|'APKG';name:string;rows:Row[];fields:string[];metadata?:Row;media?:ImportMedia[];module?:StudyModule};
export type ImportBatch={id:string;name:string;format:ImportDocument['format'];rows:Row[];metadata?:Row;media?:ImportMedia[];mapping:Mapping;links:{row:number;cardId:string}[];createdAt:number};
export type DuplicatePolicy='skip'|'merge'|'update'|'separate';
export type ImportChange={id:string;before?:Phrase;after:Phrase};
export type ImportPlan={batch:ImportBatch;changes:ImportChange[];total:number;invalid:number;duplicates:number;added:number;updated:number;skipped:number;sections:string[]};
const roles:Role[]=['de','ru','rule','forms','verb','exampleDe','exampleRu','topic','id','info','meta','hidden','discard'];
export const roleNames:Record<Role,string>={de:'Изучаемый язык / ответ',ru:'Перевод / вопрос',rule:'Правила и грамматика',forms:'Формы / управление',verb:'Глагол',exampleDe:'Пример',exampleRu:'Перевод примера',topic:'Тема / подраздел',id:'Исходный ID',info:'Дополнительные сведения',meta:'Метаданные',hidden:'Скрыть (сохранить)',discard:'Удалить из исходных данных'};
const aliases:Record<string,Role>={de:'de',german:'de',deutsch:'de',word:'de',lemma:'de',term:'de',expression:'de',sentence:'de',back:'de','немецкий':'de','слово':'de','выражение':'de',ru:'ru',russian:'ru',russisch:'ru',translation:'ru',meaning:'ru',front:'ru','перевод':'ru','русский':'ru',question:'ru',answer:'de',rule:'rule',grammar:'rule','грамматика':'rule',forms:'forms',formen:'forms',rektion:'forms',government:'forms','управление':'forms',verb:'verb',example:'exampleDe',examplede:'exampleDe',exampleru:'exampleRu',exampletranslation:'exampleRu','пример':'exampleDe',topic:'topic',category:'topic',deck:'topic',section:'topic','тема':'topic',id:'id',sourceid:'id',tags:'meta',cefr:'meta',level:'meta',frequency:'meta',freq:'meta',rank:'meta',priority:'meta',family:'meta',groupid:'meta',synonyms:'info',antonyms:'info',context:'info',dialogue:'info',notes:'info'};
const normalized=(s:string)=>s.toLowerCase().replace(/[\s_-]/g,'');
const object=(x:unknown):x is Row=>!!x&&typeof x==='object'&&!Array.isArray(x);
const safeKey=(k:string)=>!['__proto__','prototype','constructor'].includes(k);
const nonempty=(x:unknown)=>typeof x==='string'&&x.trim().length>0;
export function fieldText(x:unknown):string {return typeof x==='string'?x.trim():typeof x==='number'||typeof x==='boolean'?String(x):Array.isArray(x)?x.filter(v=>typeof v==='string'||typeof v==='number').join(' · '):'';}
export function checkJson(x:unknown,depth=0,counter={n:0}):void {
 if(++counter.n>2000000||depth>32)throw Error('Слишком сложная структура JSON');
 if(typeof x==='string'&&x.length>65536)throw Error('Поле превышает 64 КиБ');
 if(Array.isArray(x)){for(const v of x)checkJson(v,depth+1,counter);}
 else if(object(x)){for(const [k,v] of Object.entries(x)){if(!safeKey(k)||k.length>256)throw Error('Недопустимое имя поля');checkJson(v,depth+1,counter);}}
 else if(x!==null&&typeof x!=='string'&&typeof x!=='boolean'&&!(typeof x==='number'&&Number.isFinite(x)))throw Error('Неподдерживаемое значение');
}
export function parseDelimited(text:string,sep:string):string[][] {
 const rows:string[][]=[];let row:string[]=[],field='',quoted=false,closed=false;
 const pushField=()=>{if(field.length>65536||row.length>=MAX_FIELDS)throw Error('Слишком большое поле или число столбцов');row.push(field);field='';closed=false;};
 const pushRow=()=>{pushField();if(row.some(s=>s.trim())){if(rows.length>=MAX_ROWS+1)throw Error('Более '+MAX_ROWS+' строк');rows.push(row);}row=[];};
 for(let i=0;i<text.length;i++){const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;}
  else if(c===sep)pushField();
  else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();}
  else if(c==='"'&&!field&&!closed)quoted=true;
  else if(closed){if(c!==' '&&c!=='\t')throw Error('Некорректная кавычка в таблице');}
  else field+=c;
  if(field.length>65536)throw Error('Поле превышает 64 КиБ');
 }
 if(quoted)throw Error('Незакрытые кавычки');if(field||row.length||closed)pushRow();return rows;
}
function chooseDelimiter(text:string,ext:string){
 if(ext==='tsv')return '\t';
 const candidates=ext==='csv'?[',',';','\t']:['\t',';',','];
 const sample=text.slice(0,65536),last=sample.lastIndexOf('\n');
 const prefix=sample.length<text.length&&last>=0?sample.slice(0,last):sample;
 let best=candidates[0],bestScore=-1;
 for(const sep of candidates){try{const rows=parseDelimited(prefix,sep).slice(0,20);if(!rows.length)continue;
  const counts=new Map<number,number>();for(const r of rows)counts.set(r.length,(counts.get(r.length)||0)+1);
  const score=Math.max(...[...counts].filter(([w])=>w>1).map(([w,n])=>n/rows.length*100+Math.min(w,20)/20),0);
  if(score>bestScore){bestScore=score;best=sep;}
 }catch{/* malformed sample: full parser reports errors */}}
 return best;
}
export function analyzeRows(name:string,format:ImportDocument['format'],rows:Row[],metadata?:Row,module?:StudyModule):ImportDocument{
 if(!rows.length||rows.length>MAX_ROWS||!rows.every(object))throw Error('Нужен массив из 1–'+MAX_ROWS+' объектов');
 checkJson(rows);if(metadata)checkJson(metadata);const fields=[...new Set(rows.flatMap(r=>Object.keys(r)))];
 if(!fields.length||fields.length>MAX_FIELDS)throw Error('Слишком много полей или пустая таблица');
 return {name,format,rows,fields,metadata,module};
}
export function analyzeText(name:string,input:string,header?:boolean):ImportDocument{
 const text=input.replace(/^\uFEFF/,'');if(text.length>MAX_TEXT_BYTES)throw Error('Файл слишком большой');
 const ext=name.split('.').at(-1)?.toLowerCase();
 if(ext==='json'){
  const x:unknown=JSON.parse(text);checkJson(x);
  if(Array.isArray(x))return analyzeRows(name,'JSON',x);
  if(!object(x))throw Error('Нужен JSON-массив или объект с карточками');
  if(Array.isArray(x.phrases)&&Array.isArray(x.events)&&object(x.cards))throw Error('Это резервная копия. Используйте отдельное восстановление.');
  const key=['items','cards','words','entries','records','data'].find(k=>Array.isArray(x[k]));
  if(key){let m:StudyModule|undefined;try{if(key==='items'&&x.module_id)m=validateModule(x);}catch{/* generic mapping still possible */}
   const metadata=Object.fromEntries(Object.entries(x).filter(([k])=>k!==key));return analyzeRows(name,'JSON',x[key] as Row[],metadata,m);}
  return analyzeRows(name,'JSON',[x]);
 }
 if(!['csv','tsv','txt'].includes(ext||''))throw Error('Неподдерживаемый формат');
 const sep=chooseDelimiter(text,ext||'');const table=parseDelimited(text,sep);if(!table.length)throw Error('Пустой файл');
 const width=table.reduce((n,r)=>Math.max(n,r.length),0);
 const hasHeader=header??table[0].some(s=>Object.hasOwn(aliases,normalized(s)));
 const used=new Set<string>();const fields=Array.from({length:width},(_,i)=>{const base=(hasHeader?table[0][i]?.trim():'')||'Поле '+(i+1);let k=base,n=2;while(used.has(k)||!safeKey(k))k=base+' '+n++;used.add(k);return k;});
 return analyzeRows(name,ext==='csv'?'CSV':ext==='tsv'?'TSV':'TXT',table.slice(hasHeader?1:0).map(r=>Object.fromEntries(fields.map((f,i)=>[f,r[i]??'']))),{header:hasHeader,delimiter:sep});
}
export function inferMapping(doc:ImportDocument):Mapping{
 const map:Mapping=Object.fromEntries(doc.fields.map(f=>[f,aliases[normalized(f)]||'hidden']));
 const candidates=doc.format==='APKG'?doc.fields.filter(f=>!f.startsWith('anki_')&&!['deck','tags'].includes(f)):doc.fields;
 if(!Object.values(map).includes('de')&&!Object.values(map).includes('ru')&&candidates.length>=2){
  const first=doc.rows.slice(0,10).map(r=>fieldText(r[candidates[0]])).join(' ');
  const second=doc.rows.slice(0,10).map(r=>fieldText(r[candidates[1]])).join(' ');
  const reverse=/[а-яё]/i.test(first)&&!/[а-яё]/i.test(second);
  map[candidates[0]]=reverse?'ru':'de';map[candidates[1]]=reverse?'de':'ru';
  if(doc.fields[2]&&doc.fields[2]==='Поле 3')map[doc.fields[2]]='rule';
  if(doc.fields[3]&&doc.fields[3]==='Поле 4')map[doc.fields[3]]='forms';
  if(doc.fields[4]&&doc.fields[4]==='Поле 5')map[doc.fields[4]]='verb';
 }
 return map;
}
export function sampleRows(doc:ImportDocument,count=8){
 const n=Math.min(count,doc.rows.length);return Array.from({length:n},(_,i)=>Math.round(i*(doc.rows.length-1)/Math.max(1,n-1)));
}
function mapped(row:Row,map:Mapping,role:Role){return Object.entries(map).filter(([,r])=>r===role).map(([f])=>fieldText(row[f])).filter(Boolean).join('\n');}
export function cardFromRow(row:Row,map:Mapping,id:string,section='',legacy?:Phrase):Phrase|null {
 const de=mapped(row,map,'de'),ru=mapped(row,map,'ru');if(!de||!ru)return null;
 const topic=mapped(row,map,'topic'),rule=[mapped(row,map,'rule'),mapped(row,map,'info')].filter(Boolean).join('\n');
 return {...legacy,id,de,ru,rule,forms:mapped(row,map,'forms'),verb:mapped(row,map,'verb'),exampleDe:mapped(row,map,'exampleDe')||undefined,exampleRu:mapped(row,map,'exampleRu')||undefined,tag:topic||legacy?.tag||section||'Импорт',collections:[...new Set([...(legacy?.collections||[]),topic,section].filter(Boolean))]};
}
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/\|/g,' ').replace(/\s+/g,' ').trim();
const duplicateKey=(p:Phrase)=>[p.language||'de-DE',norm(p.de),norm(p.ru)].join('\u0000');
export function makeImportPlan(doc:ImportDocument,map:Mapping,existing:Phrase[],policy:DuplicatePolicy,section:string,batchId:string,createdAt=Date.now()):ImportPlan{
 if(!Object.values(map).includes('de')||!Object.values(map).includes('ru'))throw Error('Назначьте вопрос и ответ');
 const current=new Map(existing.map(p=>[p.id,p])),old=new Map(current),byContent=new Map(existing.map(p=>[duplicateKey(p),p.id])),changes=new Map<string,ImportChange>();
 const legacy=doc.module?moduleCards(doc.module):undefined;
 const links:ImportBatch['links']=[],sections=new Set<string>();let invalid=0,duplicates=0,added=0,updated=0,skipped=0;
 const set=(p:Phrase)=>{current.set(p.id,p);byContent.set(duplicateKey(p),p.id);changes.set(p.id,{id:p.id,before:old.get(p.id),after:p});p.collections?.forEach(c=>sections.add(c));};
 doc.rows.forEach((row,index)=>{
  const sourceId=mapped(row,map,'id'),originalId=legacy?.[index]?.id;
  let p=cardFromRow(row,map,'import:'+batchId+':'+index,section,legacy?.[index]);if(!p){invalid++;return;}
  if(originalId&&doc.module&&policy!=='separate'&&(!current.has(originalId)||current.get(originalId)?.sourceId===sourceId))p={...p,id:originalId};
  let found=current.has(p.id)?p.id:byContent.get(duplicateKey(p));
  if(found){duplicates++;if(policy==='skip'){links.push({row:index,cardId:found});skipped++;return;}
   if(policy==='separate'){p={...p,id:'import:'+batchId+':'+index};}
   else{const prev=current.get(found)!;
    const merged={...prev};for(const k of ['de','ru','rule','forms','verb','exampleDe','exampleRu','tag'] as const){if(p[k]&&(policy==='update'||!prev[k]))merged[k]=p[k] as never;}
    merged.collections=[...new Set([...(prev.collections||[]),...(p.collections||[])])];
    if(duplicateKey(prev)!==duplicateKey(merged)&&byContent.get(duplicateKey(prev))===found)byContent.delete(duplicateKey(prev));
    set(merged);updated++;links.push({row:index,cardId:found});return;
   }
  }
  if(current.has(p.id))throw Error('Коллизия идентификатора');set(p);added++;links.push({row:index,cardId:p.id});
 });
 const rows=doc.rows.map(row=>{const out=Object.fromEntries(Object.entries(row).filter(([k])=>map[k]!=='discard'));if(doc.format==='APKG'){if(Array.isArray(out.anki_original_fields)&&Array.isArray(row.anki_field_names))out.anki_original_fields=out.anki_original_fields.map((v,i)=>map[(row.anki_field_names as string[])[i]]==='discard'?null:v);if(Array.isArray(out.anki_media_refs))out.anki_media_refs=out.anki_media_refs.filter(r=>r&&map[r.field]!=='discard');}return out;});
 const refs=new Set(rows.flatMap(r=>Array.isArray(r.anki_media_refs)?r.anki_media_refs.map(x=>x?.name):[]));const media=doc.media?.filter(m=>refs.has(m.name));
 return {batch:{id:batchId,name:doc.name,format:doc.format,rows,metadata:doc.metadata,...(media?.length?{media}:{}),mapping:{...map},links,createdAt},changes:[...changes.values()],total:doc.rows.length,invalid,duplicates,added,updated,skipped,sections:[...sections]};
}
export function applyImport(phrases:Phrase[],plan:ImportPlan){const result=new Map(phrases.map(p=>[p.id,p]));for(const c of plan.changes)result.set(c.id,c.after);return [...result.values()];}
export function undoImport(phrases:Phrase[],changes:ImportChange[],protectedIds:Set<string>){
 const result=new Map(phrases.map(p=>[p.id,p]));
 for(const c of changes){if(JSON.stringify(result.get(c.id))!==JSON.stringify(c.after))throw Error('Карточка изменена после импорта; отмена небезопасна');if(!c.before&&protectedIds.has(c.id))throw Error('Новые карточки уже изучались; отмена небезопасна');}
 for(const c of changes){if(c.before)result.set(c.id,c.before);else result.delete(c.id);}return [...result.values()];
}
export function validateImportBatches(value:unknown,ids:Set<string>):ImportBatch[]{
 if(value===undefined)return [];if(!Array.isArray(value)||value.length>1000)throw Error('Некорректные данные импорта');const seen=new Set<string>();
 return value.map(x=>{if(!object(x)||!nonempty(x.id)||seen.has(x.id as string)||!nonempty(x.name)||!['CSV','TSV','TXT','JSON','APKG'].includes(String(x.format))||!Array.isArray(x.rows)||!object(x.mapping)||!Array.isArray(x.links)||!Number.isFinite(x.createdAt))throw Error('Некорректный архив импорта');seen.add(x.id as string);
  analyzeRows(String(x.name),x.format as ImportDocument['format'],x.rows as Row[],x.metadata as Row);
  if(!Object.values(x.mapping).every(r=>roles.includes(r as Role))||!x.links.every(l=>object(l)&&Number.isInteger(l.row)&&Number(l.row)>=0&&Number(l.row)<(x.rows as Row[]).length&&typeof l.cardId==='string'&&ids.has(l.cardId)))throw Error('Некорректные связи импорта');
  return {id:String(x.id),name:String(x.name),format:x.format as ImportDocument['format'],rows:x.rows as Row[],...(object(x.metadata)?{metadata:x.metadata}:{}),...(x.media===undefined?{}:{media:validateMedia(x.media)}),mapping:x.mapping as Mapping,links:x.links.map(l=>({row:Number((l as Row).row),cardId:String((l as Row).cardId)})),createdAt:Number(x.createdAt)};});
}
