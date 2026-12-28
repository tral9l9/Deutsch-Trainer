import type {Phrase} from './parser';
import type {Card} from './fsrs';
import type {StudyEvent} from '../App';
export type SmartFilter='all'|'due'|'new'|'errors'|'hints'|'slow'|'priority'|'duplicates';
export const memberships=(p:Phrase)=>[...new Set([p.tag||p.verb||'Без темы',...(p.collections||[])])];
const norm=(s:string)=>s.normalize('NFC').replaceAll('|',' ').replace(/\s+/g,' ').trim().toLowerCase();
export function duplicateIds(phrases:Phrase[]){const seen=new Map<string,string>(),out=new Set<string>();for(const p of phrases){const key=JSON.stringify([p.language||'de-DE',norm(p.de),norm(p.ru)]);const id=seen.get(key);if(id){out.add(id);out.add(p.id)}else seen.set(key,p.id)}return out}
export function libraryMatch(p:Phrase,filter:SmartFilter,card:Card|undefined,last:StudyEvent|undefined,duplicates:Set<string>,now=Date.now()){switch(filter){case 'due':return !!card&&+new Date(card.due)<=now;case 'new':return !card;case 'errors':return last?.ok===false;case 'hints':return (last?.hints||0)>0;case 'slow':return (last?.durationMs||0)>15000;case 'priority':return !!p.priority;case 'duplicates':return duplicates.has(p.id);default:return true}}
