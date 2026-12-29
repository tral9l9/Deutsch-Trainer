import type {Phrase} from './parser';
export type ModuleFilter={id:string;label:string;match:Record<string,string>};
export type StudyModule={module_id:string;items:Record<string,any>[];filters?:ModuleFilter[];[key:string]:unknown};
const obj=(x:any)=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const str=(x:any)=>typeof x==='string'&&x.trim().length>0;
export function validateModule(x:any):StudyModule {
 if(!obj(x)||!str(x.module_id)||!Array.isArray(x.items)||!x.items.length)throw Error('Неверный формат учебной базы');
 const ids=new Set<string>();
 for(const p of x.items){if(!obj(p)||!str(p.id)||!str(p.de)||!str(p.ru)||ids.has(p.id))throw Error('Некорректная или повторная учебная единица');ids.add(p.id);}
 const fs=new Set<string>();
 if(x.filters!==undefined){if(!Array.isArray(x.filters))throw Error('Некорректные фильтры');for(const f of x.filters){if(!obj(f)||!str(f.id)||!str(f.label)||!obj(f.match)||!Object.values(f.match).every(str)||fs.has(f.id))throw Error('Некорректный фильтр');fs.add(f.id);}}
 return x;
}
export function matches(p:Record<string,any>,f:ModuleFilter){return Object.entries(f.match).every(([k,v])=>k.endsWith('_contains')?Array.isArray(p[k.slice(0,-9)])&&p[k.slice(0,-9)].includes(v):Object.hasOwn(p,k)&&p[k]===v);}
export function moduleCards(m:StudyModule):Phrase[]{return m.items.map(p=>({id:'module:'+encodeURIComponent(m.module_id)+':'+encodeURIComponent(p.id),de:p.de,ru:p.ru,rule:typeof p.grammar==='string'?p.grammar:'',forms:typeof p.rektion==='string'?p.rektion:'',verb:typeof p.verb==='string'?p.verb:'',tag:typeof p.topic==='string'?p.topic:m.module_id,exampleDe:typeof p.example_de==='string'?p.example_de:undefined,exampleRu:typeof p.example_ru==='string'?p.example_ru:undefined,collections:[m.module_id,...(m.filters||[]).filter(f=>matches(p,f)).map(f=>m.module_id+' · '+f.label)],moduleId:m.module_id,sourceId:p.id}));}
export function mergeModule(phrases:Phrase[],m:StudyModule){const map=new Map(phrases.map(p=>[p.id,p]));for(const p of moduleCards(m)){const old=map.get(p.id);map.set(p.id,{...old,...p});}return [...map.values()];}
export function validateModules(x:any):StudyModule[]{if(x===undefined)return [];if(!Array.isArray(x))throw Error('Некорректные учебные базы');const ms=x.map(validateModule);if(new Set(ms.map(m=>m.module_id)).size!==ms.length)throw Error('Повторная база');return ms;}
