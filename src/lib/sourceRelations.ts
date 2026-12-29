import {fieldText,type Row} from './universalImport';

export type RelatedRecord={id:string;label:string;via:string[]};
export type RelationLookup=(row:Row)=>{items:RelatedRecord[];total:number};
// Only explicit identifiers are used. Unknown relationship schemas stay in the original records.
const shared=['group_id','family_id','word_family_id','lemma_id','competency_ids'] as const;
const direct=['related_ids','related_id','parent_id','depends_on'] as const;
function values(x:unknown):string[]{return (Array.isArray(x)?x:[x]).filter(v=>typeof v==='string'||typeof v==='number').map(String).filter(Boolean);}
export function createRelationLookup(rows:Row[]):RelationLookup{
 let byId:Map<string,number[]>|undefined,byShared:Map<string,number[]>|undefined;
 function build(){
  byId=new Map();byShared=new Map();
  const add=(map:Map<string,number[]>,key:string,i:number)=>{const a=map.get(key);if(a)a.push(i);else map.set(key,[i]);};
  rows.forEach((r,i)=>{
   for(const id of values(r.id))add(byId!,id,i);
   for(const f of shared)for(const id of new Set(values(r[f])))add(byShared!,f+'\u0000'+id,i);
  });
 }
 return row=>{
  if(!byId||!byShared)build();
  const matches=new Map<number,Set<string>>();
  const add=(indices:number[]|undefined,via:string)=>{for(const i of indices||[]){if(rows[i]===row)continue;const tags=matches.get(i)||new Set<string>();tags.add(via);matches.set(i,tags);}};
  for(const f of shared)for(const id of values(row[f]))add(byShared!.get(f+'\u0000'+id),f);
  for(const f of direct)for(const id of values(row[f]))add(byId!.get(id),f);
  const items=[...matches].slice(0,10).map(([i,via])=>({id:fieldText(rows[i].id)||'Строка '+(i+1),label:[fieldText(rows[i].de)||fieldText(rows[i].lemma),fieldText(rows[i].ru)||fieldText(rows[i].translation)].filter(Boolean).join(' — '),via:[...via]}));
  return {items,total:matches.size};
 };
}
