import type {Phrase} from './parser';
import type {StudyEvent} from '../App';
export function constructionStats(phrases:Phrase[],events:StudyEvent[]){
 const byId=new Map(phrases.map(p=>[p.id,p]));
 const groups=new Map<string,{label:string;attempts:number;correct:number;ids:Set<string>;failed:Set<string>}>();
 const last=new Map<string,StudyEvent>();
 for(const e of events){const p=byId.get(e.id);if(!p)continue;const label=(p as Phrase&{tag?:string}).tag||p.verb||'Без категории';const g=groups.get(label)||{label,attempts:0,correct:0,ids:new Set<string>(),failed:new Set<string>()};g.attempts++;g.correct+=Number(e.ok);g.ids.add(e.id);groups.set(label,g);last.set(e.id,e)}
 return [...groups.values()].map(g=>({...g,accuracy:Math.round(100*g.correct/g.attempts),practice:phrases.filter(p=>g.ids.has(p.id)&&last.get(p.id)?.ok===false)})).sort((a,b)=>a.accuracy-b.accuracy||b.attempts-a.attempts);
}
