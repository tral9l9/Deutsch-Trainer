import type {Phrase} from './parser';
import {cardFromRow,inferMapping,roleNames,type ImportBatch,type ImportDocument,type Mapping,type Role,type Row} from './universalImport';
import type {StudyModule} from './structuredImport';
import {isActivity,type Activity} from './activities';
import {createRelationLookup,type RelationLookup} from './sourceRelations';

export type CardPrefs={favorite?:boolean;archived?:boolean;priority?:boolean;collections?:string[]};
export type CardProfile={id:string;name:string;source:string;mapping:Mapping;languageExercises:boolean;prefs?:Record<string,CardPrefs>};
export type ProfileDraft=Pick<CardProfile,'name'|'source'|'mapping'|'languageExercises'>;
export type Resume={ids:string[];index:number;kind:Activity|'correction'|null;correct:number};
export type ImportTemplate={format:ImportDocument['format'];fields:string[];mapping:Mapping};
export type ProfileData={phrases:Phrase[];imports?:ImportBatch[];modules?:StudyModule[];profiles?:CardProfile[];activeProfile?:string;profileResumes?:Record<string,Resume>;resume?:Resume;templates?:ImportTemplate[]};
export type SourceRecord={key:string;row:Row;base?:Phrase};
export type ProfileSource={id:string;name:string;records:SourceRecord[];fields:string[];suggested:Mapping};
const object=(x:unknown):x is Row=>!!x&&typeof x==='object'&&!Array.isArray(x);
const safeField=(k:string)=>k.length>0&&k.length<=256&&!['__proto__','prototype','constructor'].includes(k);
const profileId=(s:unknown):s is string=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(s);
const sourceFields=(rows:SourceRecord[])=>[...new Set(rows.flatMap(r=>Object.keys(r.row)))].filter(safeField);
export function sourceOptions(s:ProfileData){return [{id:'base',name:'Основные карточки',count:s.phrases.length},...(s.imports||[]).map(b=>({id:'batch:'+b.id,name:b.name,count:b.rows.length})),...(s.modules||[]).map(m=>({id:'module:'+m.module_id,name:m.module_id,count:m.items.length}))];}
export function readSource(s:ProfileData,source:string):ProfileSource|null{
 let records:SourceRecord[],name:string,stored:Mapping|undefined,format:ImportDocument['format']='JSON';
 if(source==='base'){name='Основные карточки';records=s.phrases.map(p=>({key:p.id,row:p as unknown as Row,base:p}));}
 else if(source.startsWith('batch:')){
  const b=s.imports?.find(b=>'batch:'+b.id===source);if(!b)return null;name=b.name;stored=b.mapping;format=b.format;
  const byId=new Map(s.phrases.map(p=>[p.id,p])),links=new Map(b.links.map(l=>[l.row,l.cardId]));
  records=b.rows.map((row,i)=>({key:String(i),row,base:byId.get(links.get(i)||'')}));
 }else if(source.startsWith('module:')){
  const m=s.modules?.find(m=>'module:'+m.module_id===source);if(!m)return null;name=m.module_id;
  const byId=new Map(s.phrases.filter(p=>p.moduleId===m.module_id).map(p=>[p.sourceId,p]));
  records=m.items.map(row=>({key:String(row.id),row,base:byId.get(String(row.id))}));
 }else return null;
 const fields=sourceFields(records).filter(f=>source!=='base'||['id','de','ru','rule','forms','verb','tag','source','government','IDS','language','exampleDe','exampleRu','moduleId','sourceId','rank','freq','block','favorite','archived','priority','distractors','collections'].includes(f));
 const inferred=inferMapping({name,format,rows:records.slice(0,10).map(r=>r.row),fields});
 const suggested=Object.fromEntries(fields.map(f=>[f,stored?.[f]&&stored[f]!=='discard'?stored[f]:inferred[f]||'hidden']));
 return {id:source,name,records,fields,suggested};
}
export function taskId(profile:string,key:string){return 'profile:'+profile+':'+key;}
export function sameTask(a:ProfileDraft,b:ProfileDraft){
 const main=(p:ProfileDraft)=>Object.entries(p.mapping).filter(([,v])=>v==='de'||v==='ru');
 return a.source===b.source&&a.languageExercises===b.languageExercises&&JSON.stringify(main(a))===JSON.stringify(main(b));
}
export function makeProfileCard(profile:CardProfile,record:SourceRecord):Phrase|null {
 const id=taskId(profile.id,record.key),p=cardFromRow(record.row,profile.mapping,id,'',record.base);
 if(!p)return null;
 return {...p,favorite:false,priority:false,archived:!!record.base?.archived,...profile.prefs?.[id]};
}
export function projectProfile(s:ProfileData,profile:CardProfile):{cards:Phrase[];sourceRows:Map<string,{name:string;row:Row}>;lookup?:RelationLookup;invalid:number}{
 const source=readSource(s,profile.source),cards:Phrase[]=[],sourceRows=new Map<string,{name:string;row:Row}>();let invalid=0;
 if(!source)return {cards,sourceRows,invalid};
 for(const r of source.records){const p=makeProfileCard(profile,r);if(p){cards.push(p);sourceRows.set(p.id,{name:source.name,row:r.row});}else invalid++;}
 return {cards,sourceRows,lookup:createRelationLookup(source.records.map(r=>r.row)),invalid};
}
export function currentProfile(s:ProfileData){return s.profiles?.find(p=>p.id===s.activeProfile);}
export function profileCards(s:ProfileData){const p=currentProfile(s);return p?projectProfile(s,p).cards:s.phrases;}
export function activeResume(s:ProfileData){return currentProfile(s)?s.profileResumes?.[s.activeProfile!]:s.resume;}
export function withResume<T extends ProfileData>(s:T,resume:Resume|undefined):T{
 const p=currentProfile(s);if(!p)return {...s,resume};
 const resumes={...s.profileResumes};if(resume)resumes[p.id]=resume;else delete resumes[p.id];
 return {...s,profileResumes:resumes};
}
function cleanMapping(x:unknown,discard:boolean){if(!object(x)||Object.keys(x).length>256)throw Error('Некорректное сопоставление полей');
 const entries=Object.entries(x);if(entries.some(([k,v])=>!safeField(k)||typeof v!=='string'||!Object.hasOwn(roleNames,v)||(!discard&&v==='discard')))throw Error('Некорректное назначение поля');
 const map=Object.fromEntries(entries) as Mapping;if(!Object.values(map).includes('de')||!Object.values(map).includes('ru'))throw Error('Назначьте вопрос и ответ');return map;
}
function cleanPrefs(x:unknown):CardPrefs{
 if(!object(x))throw Error('Некорректные настройки карточки');const out:CardPrefs={};
 for(const k of ['favorite','archived','priority'] as const)if(x[k]!==undefined){if(typeof x[k]!=='boolean')throw Error('Некорректные настройки карточки');out[k]=x[k];}
 if(x.collections!==undefined){if(!Array.isArray(x.collections)||x.collections.length>100||!x.collections.every(c=>typeof c==='string'&&c.length<=256))throw Error('Некорректные подразделы');out.collections=[...new Set(x.collections as string[])];}
 return out;
}
export function taskValidator(s:ProfileData){
 const baseIds=new Set(s.phrases.map(p=>p.id)),profiles=new Map((s.profiles||[]).map(p=>[p.id,p])),sources=new Map<string,Set<string>>();
 return (id:string)=>{
  if(baseIds.has(id))return true;
  if(!id.startsWith('profile:'))return false;
  const sep=id.indexOf(':',8);if(sep<0)return false;const p=profiles.get(id.slice(8,sep));if(!p)return false;
  let keys=sources.get(p.source);if(!keys){keys=new Set(readSource(s,p.source)?.records.map(r=>r.key)||[]);sources.set(p.source,keys);}
  return keys.has(id.slice(sep+1));
 };
}
export function validateProfiles(value:unknown,data:ProfileData):CardProfile[]{
 if(value===undefined)return [];if(!Array.isArray(value)||value.length>100)throw Error('Некорректные учебные профили');
 const ids=new Set<string>(),baseIds=new Set(data.phrases.map(p=>p.id)),sourceCache=new Map<string,Set<string>>();
 return value.map(p=>{
  if(!object(p)||!profileId(p.id)||ids.has(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>100||typeof p.source!=='string'||typeof p.languageExercises!=='boolean')throw Error('Некорректный учебный профиль');
  ids.add(p.id);let keys=sourceCache.get(p.source);
  if(!keys){const source=readSource(data,p.source);if(!source)throw Error('Исходные данные профиля отсутствуют');keys=new Set(source.records.map(r=>r.key));sourceCache.set(p.source,keys);}
  // Never let a generated task collide with a legacy/base identity.
  if([...baseIds].some(id=>id.startsWith('profile:'+p.id+':')&&keys!.has(id.slice(('profile:'+p.id+':').length))))throw Error('Коллизия идентификатора профиля');
  const out:CardProfile={id:p.id,name:p.name,source:p.source,mapping:cleanMapping(p.mapping,false),languageExercises:p.languageExercises};
  if(p.prefs!==undefined){if(!object(p.prefs)||Object.keys(p.prefs).length>keys.size)throw Error('Некорректные настройки профиля');
   const prefix='profile:'+p.id+':';
   out.prefs=Object.fromEntries(Object.entries(p.prefs).map(([k,v])=>{if(!k.startsWith(prefix)||!keys!.has(k.slice(prefix.length)))throw Error('Неизвестная карточка профиля');return [k,cleanPrefs(v)];}));
  }return out;
 });
}
export function saveProfileDefinition(data:ProfileData,draft:ProfileDraft,editing:string|undefined,newId:string){
 const source=readSource(data,draft.source);if(!source?.records.length)throw Error('Нет исходных записей');
 const name=draft.name.trim(),map=cleanMapping(draft.mapping,false);
 if(!name||name.length>100||Object.keys(map).some(k=>!source.fields.includes(k)))throw Error('Некорректное название или поле профиля');
 const old=data.profiles?.find(p=>p.id===editing);if(editing&&!old)throw Error('Профиль не найден');
 const safeDraft:ProfileDraft={...draft,name,mapping:map},keep=!!old&&sameTask(old,safeDraft);
 const existing=data.profiles||[];if(!keep&&existing.length>=100)throw Error('Лимит профилей достигнут');
 const used=new Set(existing.filter(p=>!keep||p.id!==old!.id).map(p=>p.name.toLocaleLowerCase()));
 let unique=name,n=2;while(used.has(unique.toLocaleLowerCase())){unique=name.slice(0,94)+' · '+n++;}
 const p:CardProfile={...safeDraft,name:unique,id:keep?old!.id:newId,...(keep&&old!.prefs?{prefs:old!.prefs}:{})};
 if(!profileId(p.id)||!keep&&existing.some(x=>x.id===p.id))throw Error('Коллизия идентификатора профиля');
 const baseIds=new Set(data.phrases.map(p=>p.id));let valid=0;
 for(const r of source.records){const c=makeProfileCard(p,r);if(c){if(baseIds.has(c.id))throw Error('Коллизия идентификатора задачи');valid++;}}
 if(!valid)throw Error('Ни одной записи с непустыми вопросом и ответом');
 return {profiles:keep?existing.map(x=>x.id===p.id?p:x):[...existing,p],profile:p,valid,invalid:source.records.length-valid,newIdentity:!keep};
}
export function updateProfilePrefs(data:ProfileData,profile:CardProfile,items:Phrase[]):CardProfile{
 const ids=new Set(readSource(data,profile.source)?.records.map(r=>taskId(profile.id,r.key))||[]),prefs={...profile.prefs};
 for(const p of items){if(!ids.has(p.id))throw Error('Неизвестная карточка профиля');prefs[p.id]=cleanPrefs({favorite:!!p.favorite,archived:!!p.archived,priority:!!p.priority,collections:p.collections||[]});}
 return {...profile,prefs};
}
export function templateSignature(t:Pick<ImportTemplate,'format'|'fields'>){return JSON.stringify([t.format,t.fields]);}
export function validateTemplates(value:unknown):ImportTemplate[]{
 if(value===undefined)return [];if(!Array.isArray(value)||value.length>100)throw Error('Некорректные шаблоны импорта');
 const keys=new Set<string>();return value.map(t=>{
  if(!object(t)||!['CSV','TSV','TXT','JSON','APKG'].includes(String(t.format))||!Array.isArray(t.fields)||!t.fields.length||t.fields.length>128||!t.fields.every(f=>typeof f==='string'&&safeField(f))||new Set(t.fields).size!==t.fields.length)throw Error('Некорректный шаблон импорта');
  const fields=t.fields as string[],mapping=cleanMapping(t.mapping,true);if(fields.some(f=>!Object.hasOwn(mapping,f))||Object.keys(mapping).some(f=>!fields.includes(f)))throw Error('Поля шаблона не совпадают');
  const out={format:t.format as ImportDocument['format'],fields,mapping},key=templateSignature(out);if(keys.has(key))throw Error('Повторный шаблон');keys.add(key);return out;
 });
}
export function saveTemplate(templates:ImportTemplate[]|undefined,template:ImportTemplate){const t=validateTemplates([template])[0],key=templateSignature(t);return [...(templates||[]).filter(x=>templateSignature(x)!==key),t].slice(-100);}
export function validateResume(x:unknown,allowed:(id:string)=>boolean):Resume{
 if(!object(x)||!Array.isArray(x.ids)||!x.ids.length||x.ids.length>100000||!x.ids.every(id=>typeof id==='string'&&allowed(id))||!Number.isInteger(x.index)||Number(x.index)<0||Number(x.index)>=x.ids.length||!(x.kind===null||x.kind==='correction'||isActivity(x.kind))||!Number.isInteger(x.correct)||Number(x.correct)<0||Number(x.correct)>Number(x.index))throw Error('Некорректная очередь обучения');
 return {ids:x.ids as string[],index:Number(x.index),kind:x.kind as Resume['kind'],correct:Number(x.correct)};
}
