import {test,expect} from 'vitest';
import deck from '../deck.json';
import {alternative,automaticity,frame,transform} from './patterns';
import {chooseTask} from './activities';
import {diagnose} from './diagnostics';
import type {StudyEvent} from '../App';

const event:StudyEvent={id:'23',at:1,ok:true,hints:0,rating:3,activity:'transform'};
const card=(id:string)=>deck.find(p=>p.id===id)!;
const stage=(id:string,n:number)=>transform(card(id),Array(n).fill({...event,id}))!;
test('only anchored alternatives preserve meaning',()=>{
  expect(alternative(card('51'),'Heute bleibe ich zu Hause')).toBe(true);
  expect(alternative(card('51'),'Heute bleibe ich nicht zu Hause')).toBe(false);
  expect(alternative({...card('51'),ru:'изменено'},'Heute bleibe ich zu Hause')).toBe(false);
  expect(frame({...card('23'),de:'Ich sehe dich'})).toBeUndefined();
});
test('all stages cycle without duplicate answers',()=>{
  const pool=deck.filter(frame);
  expect(pool.length).toBe(24);
  for(const p of pool){
    const targets=new Set<string>();
    for(let i=0;i<8;i++){
      const ex=stage(p.id,i);
      if(i && !ex.index)break;
      expect(ex.target).not.toMatch(/undefined|  /);
      targets.add(ex.target);
    }
    expect(targets.size).toBe(frame(p)![6]?7:8);
  }
});
test('case, irregular verbs and separable particles',()=>{
  expect(stage('23',0).target).toBe('Ich helfe ihm');
  expect(stage('14',2).target).toBe('Siehst du mich');
  expect(stage('7',3).target).toBe('Ich habe dir den Schlüssel gegeben');
  expect(stage('chunk-4',7).target).toBe('Ich glaube, dass ich dich anrufe');
  expect(stage('chunk-4',4).target).toBe('Ich kann dich anrufen');
  expect(diagnose('Ich antworte dir','Ich antworte dich')[0].cue).toContain('Dativ');
});
test('repair and support do not advance difficulty',()=>{
  expect(chooseTask(card('23'),[{...event,activity:'speed',ok:false,issue:'pronoun'}],deck,0)).toBe('transform');
  expect(transform(card('23'),[{...event,hints:1},{...event,ok:false}])?.index).toBe(0);
});
test('writing evidence excludes missing times and other tasks',()=>{
  const fast:StudyEvent={...event,activity:'speed',targetMs:1000,durationMs:800};
  expect(automaticity([event,fast,{...fast,hints:1},{...fast,durationMs:1200},{...fast,durationMs:undefined}])).toEqual({total:3,independent:1});
});
import {skillProfile} from './skills';
import {validateBackup} from './backup';
test('only explicit unedited speech contributes and export discards raw fields',()=>{
  const spoken={...event,activity:'speak' as const, recognized:true,transcript:'private'};
  const data=validateBackup({phrases:[{...card('23'),forms:'',verb:'helfen'}],events:[spoken],cards:{},limits:[10,100]});
  expect(JSON.stringify(data)).not.toContain('private');
  expect(skillProfile([...data.events,{...spoken,recognized:false}]).oral.attempts).toBe(1);
});
