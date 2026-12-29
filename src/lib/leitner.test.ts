import {describe,it,expect} from 'vitest';
import {answer,available,emptyLeitner,ensureDaily,nextTask,plusDays,startSession,studyDay,validateConfig,validateLeitner} from './leitner';
let day='2026-03-28';const scope='base',rng=()=>.999;
const setup=(ids=['a'],extraMode:'ask'|'always'|'off'='ask')=>{const s=emptyLeitner();s.config.extraMode=extraMode;return startSession(ensureDaily(s,scope,ids,day,rng),scope,'all');};
describe('Leitner scheduler and persisted daily queue',()=>{
 it('runs all seven boxes and long-term control from actual review dates',()=>{
  let s=setup(['a'],'off'),d=day;
  s=answer(s,scope,d,'a','read','read');expect(s.cards.a).toMatchObject({box:2,due:plusDays(d,1),firstDay:d});
  for(const [box,interval] of [[3,3],[4,7],[5,15],[6,30],[7,60],[7,90]]){
   d=plusDays(s.cards.a.due,2);s=startSession(ensureDaily(s,scope,['a'],d,rng),scope,'all');
   s=answer(s,scope,d,'a','remember','review');expect(s.cards.a).toMatchObject({box,due:plusDays(d,interval),lastDay:d,firstDay:day});
   expect(nextTask(s,scope,d)).toBeUndefined();
  }
  expect(s.cards.a.successes).toBe(6);
 });
 it('one optional task only for a genuinely new card, persists offers and never changes due',()=>{
  let s=setup(['a','b']);
  s=answer(s,scope,day,'a','read','read');expect(nextTask(s,scope,day)).toEqual({id:'a',kind:'offer'});
  s=validateLeitner(JSON.parse(JSON.stringify(s)),id=>['a','b'].includes(id),[]);
  s=answer(s,scope,day,'a','yes','offer');
  expect(nextTask(s,scope,day)).toEqual({id:'b',kind:'read'});
  s=answer(s,scope,day,'b','read','read');s=answer(s,scope,day,'b','no','offer');
  expect(nextTask(s,scope,day)).toEqual({id:'a',kind:'extra'});
  const before=s.cards.a;s=answer(s,scope,day,'a','forget','extra');
  expect(s.cards.a).toMatchObject({box:2,due:before.due,lastDay:before.lastDay,extras:1,errors:0});
  expect(()=>answer(s,scope,day,'a','remember','extra')).toThrow();
  expect(nextTask(s,scope,day)).toBeUndefined();
  const tomorrow=plusDays(day,1);s=startSession(ensureDaily(s,scope,['a','b'],tomorrow,rng),scope,'all');
  s=answer(s,scope,tomorrow,'a','forget','review');expect(s.cards.a).toMatchObject({box:1,firstDay:day,due:plusDays(tomorrow,1),errors:1});
  expect(nextTask(s,scope,tomorrow)).toEqual({id:'b',kind:'review'});
  s=startSession(ensureDaily(s,scope,['a'],plusDays(tomorrow,1),rng),scope,'all');
  s=answer(s,scope,plusDays(tomorrow,1),'a','read','read');
  expect(s.cards.a).toMatchObject({box:2,firstDay:day,due:plusDays(tomorrow,2)});expect(nextTask(s,scope,plusDays(tomorrow,1))).toBeUndefined();
 });
 it('expires voluntary tasks at rollover, preserves mandatory work and blocks backwards day',()=>{
  let s=setup(['a','b'],'always');s=answer(s,scope,day,'a','read','read');
  const tomorrow=plusDays(day,1);s=ensureDaily(s,scope,['a','b'],tomorrow,rng);
  expect(s.queues.base.extras).toEqual([]);expect(s.queues.base.pending).toEqual(['a','b']);
  expect(ensureDaily(s,scope,['a','b'],day,rng)).toBe(s);expect(nextTask(s,scope,day)).toBeUndefined();
 });
 it('prioritizes overdue then today then returned then new, reserves daily budget and shares it between sections',()=>{
  let s=setup(['a','b','c','d'],'off');s=answer(s,scope,day,'a','read','read');s=answer(s,scope,day,'b','read','read');
  const tomorrow=plusDays(day,1);s=startSession(ensureDaily(s,scope,['a','b','c','d'],tomorrow,rng),scope,'all');
  s=answer(s,scope,tomorrow,'a','forget','review');const d=plusDays(tomorrow,1);
  s=ensureDaily(s,scope,['a','b','c','d'],d,rng);s.config.totalLimit=2;
  expect(s.queues.base.pending).toEqual(['b','a','c','d']);expect(available(s,s.queues.base,'new',['c'])).toEqual([]);
  s=startSession(s,scope,'reviews',['a']);s=answer(s,scope,d,'a','read','read');
  s=startSession(s,scope,'all');expect(nextTask(s,scope,d)).toEqual({id:'b',kind:'review'});
  s=answer(s,scope,d,'b','remember','review');expect(available(s,s.queues.base)).toEqual([]);expect(s.queues.base.pending).toEqual(['c','d']);
 });
 it('separates profile task IDs and settings preserve already assigned due dates',()=>{
  let s=setup(['a'],'off');s=answer(s,scope,day,'a','read','read');const due=s.cards.a.due;
  s.config=validateConfig({...s.config,intervals:[1,4,8,16,32,64]});
  s=startSession(ensureDaily(s,'profile:p',['profile:p:a'],day,rng),'profile:p','all');
  expect(nextTask(s,'profile:p',day)?.id).toBe('profile:p:a');expect(s.cards.a.due).toBe(due);
  expect(()=>validateConfig({...s.config,intervals:[1,4,4,8,16,32]})).toThrow();
  expect(()=>validateLeitner({...s,queues:{...s.queues,base:{...s.queues.base,pending:['a']}}},()=>true,['p'])).toThrow();
 });
 it('uses fixed calendar timezone across DST and travel',()=>{
  expect(studyDay('Europe/Berlin',new Date('2026-03-28T23:30:00Z'))).toBe('2026-03-29');
  expect(studyDay('America/New_York',new Date('2026-03-28T23:30:00Z'))).toBe('2026-03-28');
  expect(plusDays('2026-03-29',1)).toBe('2026-03-30');
 });
});
