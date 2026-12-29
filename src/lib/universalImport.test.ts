import {describe,it,expect} from 'vitest';
import {analyzeText,inferMapping,makeImportPlan,applyImport,undoImport,parseDelimited,sampleRows,validateImportBatches} from './universalImport';
import {validateBackup} from './backup';
const source=()=>analyzeText('cards.csv','de,ru,grammar,id,group_id\nhelfen,помогать,Dativ,h1,g1\ngehen,идти,,h2,g2\n,ошибка,,h3,g3');
describe('universal import',()=>{
 it('parses CSV quotes, escaped quotes, CRLF and multiline cells; TSV and reversed legacy TXT',()=>{
  expect(parseDelimited('a,b\r\n"eins, zwei","a ""b""\n c"',',')).toEqual([['a','b'],['eins, zwei','a "b"\n c']]);
  const t=analyzeText('a.tsv','de\tru\nHallo\tПривет');expect(t.rows[0]).toEqual({de:'Hallo',ru:'Привет'});
  const d=analyzeText('a.txt','Я | приду;Ich | komme;Regel');expect(inferMapping(d)).toMatchObject({'Поле 1':'ru','Поле 2':'de','Поле 3':'rule'});
 });
 it('keeps arbitrary structured fields and metadata, excludes only explicit discard, reports invalid',()=>{
  const d=source(),m={...inferMapping(d),grammar:'discard' as const};
  const p=makeImportPlan(d,m,[],'skip','Verben','b',1);
  expect(p).toMatchObject({total:3,invalid:1,added:2,duplicates:0,sections:['Verben']});
  expect(p.batch.rows[0]).toEqual({de:'helfen',ru:'помогать',id:'h1',group_id:'g1'});
  expect(p.changes[0].after.collections).toContain('Verben');expect(sampleRows(d)).toEqual([0,1,2]);
 });
 it('uses explicit mappings for unknown fields and preserves complex links without interpretation',()=>{
  const d=analyzeText('a.json',JSON.stringify({name:'DB',relations:[{a:'1',b:'2'}],items:[{x:'a',z:'б',refs:['1','2']},{x:'c',z:'д'}]}));
  const p=makeImportPlan(d,{x:'de',z:'ru',refs:'hidden'},[],'skip','','batch',1);
  expect(p.batch.metadata?.relations).toEqual([{a:'1',b:'2'}]);expect(p.batch.rows[0].refs).toEqual(['1','2']);
  expect(p.batch.links).toHaveLength(2);
 });
 it('detects duplicates and applies four policies without replacing identity or favorites',()=>{
  const d=source(),m=inferMapping(d);
  const old=applyImport([],makeImportPlan(d,m,[],'skip','','before',1));old[0]={...old[0],favorite:true,rule:''};
  const skip=makeImportPlan(d,m,old,'skip','','b',2);expect(skip).toMatchObject({duplicates:2,added:0,skipped:2});
  const merged=makeImportPlan(d,m,old,'merge','Test','b',2);expect(merged.changes[0].after).toMatchObject({id:old[0].id,favorite:true,rule:'Dativ',collections:['Test']});
  const updated=makeImportPlan(d,m,old,'update','','b',2);expect(updated.changes[0].after.id).toBe(old[0].id);
  const separate=makeImportPlan(d,m,old,'separate','','b',2);expect(separate.added).toBe(2);expect(new Set(applyImport(old,separate).map(p=>p.id)).size).toBe(4);
  expect(undoImport(applyImport(old,merged),merged.changes,new Set([old[0].id]))).toEqual(old);
  expect(()=>undoImport(applyImport(old,separate),separate.changes,new Set([separate.changes[0].id]))).toThrow();
 });
 it('preserves batch links in backup and rejects broken links',()=>{
  const d=source(),p=makeImportPlan(d,inferMapping(d),[],'skip','','b',1);
  const state={baseKey:'module:My DB',imports:[p.batch],phrases:applyImport([],p),cards:{},events:[],limits:[10,100],light:false};
  const restored=validateBackup(JSON.parse(JSON.stringify(state)));expect(restored.imports).toEqual(state.imports);expect(restored.baseKey).toBe(state.baseKey);
  expect(()=>validateImportBatches([{...p.batch,links:[{row:0,cardId:'missing'}]}],new Set())).toThrow();
 });
 it('rejects dangerous keys, malformed quotes and oversized fields',()=>{
  expect(()=>analyzeText('bad.json','[{"__proto__":{"bad":true},"de":"a","ru":"б"}]')).toThrow();
  expect(()=>parseDelimited('"unfinished',',')).toThrow();
  expect(()=>parseDelimited('a'.repeat(65537),',')).toThrow();
 });
});
