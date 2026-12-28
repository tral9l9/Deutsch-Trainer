import{test,expect}from'vitest';
import{validateBackup,serializeBackup}from'./backup';
import{fresh,review,restore,Rating}from'./fsrs';
const base={phrases:[],events:[],cards:{},limits:[10,100],light:false};
test('backup strips unrelated secrets',()=>{expect(validateBackup({...base,apiKey:'secret'})).toEqual(base)});
test('invalid limits rejected',()=>{expect(()=>validateBackup({...base,limits:[-1,100]})).toThrow()});
test('nested secrets excluded and FSRS dates roundtrip',()=>{
 const secret='TEST_SECRET_DO_NOT_EXPORT';
 const card=review(fresh(),Rating.Good);
 const state={...base,apiKey:secret,ai:{keys:[secret]},phrases:[{id:'1',de:'Ich | komme.',ru:'Я | приду.',rule:'',forms:'',verb:'kommen',distractors:['gehe'],apiKey:secret}],cards:{'1':{...card,token:secret}},events:[{id:'1',at:Date.now(),ok:true,rating:3,errors:2,hints:1,mode:"tail_given",authorization:secret}]};
 const json=serializeBackup(state);
 expect(json).not.toContain(secret);
 expect(json).not.toContain('apiKey');
 const imported=validateBackup(JSON.parse(json));
 expect(imported.phrases[0].distractors).toEqual(['gehe']);
 expect(restore(imported.cards['1'] as any).due.getTime()).toBe(card.due.getTime());
 expect(imported.events).toHaveLength(1);
 expect(imported.events[0]).toMatchObject({errors:2,hints:1,mode:"tail_given"});
});
