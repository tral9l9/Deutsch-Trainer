import {describe,it,expect} from 'vitest';
import {analyzeText,inferMapping,makeImportPlan,applyImport,type Mapping} from './universalImport';
import {activeResume,currentProfile,projectProfile,readSource,saveProfileDefinition,saveTemplate,taskId,taskValidator,updateProfilePrefs,withResume,validateProfiles,validateTemplates,type ProfileData,type ProfileDraft} from './cardProfiles';
import {validateBackup,serializeBackup} from './backup';
import {fresh,review,Rating} from './fsrs';

const doc=analyzeText('verbs.json',JSON.stringify({name:'Deutsch',items:[
 {id:'a',de:'helfen',ru:'помогать',grammar:'Dativ',example_de:'Kannst du mir helfen?',forms:'half',group_id:'v'},
 {id:'b',de:'gehen',ru:'идти',grammar:'in/zu',example_de:'Ich gehe nach Hause.',forms:'ging',group_id:'v'},
 {id:'c',de:'warten',ru:'',grammar:'auf + Akkusativ',example_de:'Ich warte auf dich.',forms:'wartete',group_id:'v'},
]}));
const plan=makeImportPlan(doc,inferMapping(doc),[],'skip','Verben','batch',1);
const base:ProfileData={phrases:applyImport([],plan),imports:[plan.batch]};
const grammar:ProfileDraft={name:'Управление',source:'batch:batch',mapping:{de:'ru',grammar:'de',example_de:'exampleDe',ru:'hidden',forms:'hidden',id:'meta',group_id:'meta'},languageExercises:false};
const vocabulary:ProfileDraft={name:'Слова',source:'batch:batch',mapping:{de:'de',ru:'ru',grammar:'rule'},languageExercises:true};
describe('card profiles',()=>{
 it('generates independent task identities from a single set of original rows, including newly usable rows',()=>{
  const g=saveProfileDefinition(base,grammar,undefined,'grammar');
  const v=saveProfileDefinition({...base,profiles:g.profiles},vocabulary,undefined,'vocab');
  const source=base.imports![0];expect(source.rows).toHaveLength(3);expect(base.phrases).toHaveLength(2);
  expect(g.valid).toBe(3);expect(v.valid).toBe(2);expect(projectProfile(base,g.profile).cards[0]).toMatchObject({id:taskId('grammar','0'),ru:'helfen',de:'Dativ',exampleDe:'Kannst du mir helfen?'});
  expect(projectProfile(base,v.profile).cards[0]).toMatchObject({id:taskId('vocab','0'),de:'helfen',ru:'помогать'});
  expect(projectProfile(base,g.profile).sourceRows.get(taskId('grammar','0'))?.row).toBe(source.rows[0]);
  expect(taskValidator({...base,profiles:v.profiles})(taskId('vocab','2'))).toBe(true); // previously reviewed tasks remain valid even if temporarily incomplete
  expect(taskValidator({...base,profiles:v.profiles})(taskId('vocab','99'))).toBe(false);
 });
 it('only supplementary display edits retain the same identity; changing question/answer creates a new selectable profile',()=>{
  const first=saveProfileDefinition(base,grammar,undefined,'p');
  const view={...base,profiles:first.profiles};
  const prefs=updateProfilePrefs(view,first.profile,[{...projectProfile(view,first.profile).cards[0],favorite:true,archived:true}]);
  const edited=saveProfileDefinition({...view,profiles:[prefs]},{...grammar,mapping:{...grammar.mapping,forms:'info'}},'p','unused');
  expect(edited.newIdentity).toBe(false);expect(edited.profile.id).toBe('p');expect(edited.profile.prefs).toEqual(prefs.prefs);
  expect(projectProfile(view,edited.profile).cards[0]).toMatchObject({id:taskId('p','0'),favorite:true,archived:true,rule:'half'});
  const changed=saveProfileDefinition({...view,profiles:edited.profiles},{...grammar,mapping:{...grammar.mapping,grammar:'hidden',forms:'de'}},'p','new');
  expect(changed.newIdentity).toBe(true);expect(changed.profiles).toHaveLength(2);expect(changed.profiles[0].id).toBe('p');expect(changed.profile.prefs).toBeUndefined();
  expect(base.phrases[0].favorite).toBeUndefined();
 });
 it('separates checkpoints for default and user profiles',()=>{
  const g=saveProfileDefinition(base,grammar,undefined,'p');
  const original={ids:[base.phrases[0].id],index:0,correct:0,kind:null};
  let s:ProfileData={...base,profiles:g.profiles,resume:original,activeProfile:'p'};
  const q={ids:[taskId('p','0'),taskId('p','1')],index:1,correct:0,kind:null};
  s=withResume(s,q);expect(s.resume).toEqual(original);expect(activeResume(s)).toEqual(q);
  expect(activeResume({...s,activeProfile:''})).toEqual(original);expect(withResume(s,undefined).resume).toEqual(original);
 });
 it('roundtrips profile definitions, FSRS identities, raw records, templates, settings and queues in safe backup',()=>{
  const saved=saveProfileDefinition(base,grammar,undefined,'p');
  const id=taskId('p','0'),other=taskId('p','1'),card=review(fresh(),Rating.Good);
  const state={...base,baseKey:'module:Test',profiles:saved.profiles,activeProfile:'p',templates:saveTemplate(undefined,{fields:doc.fields,format:doc.format,mapping:inferMapping(doc)}),profileResumes:{p:{ids:[id,other],index:1,kind:null,correct:0}},cards:{[id]:card},events:[{id,at:1,ok:true,rating:3}],limits:[10,100],light:false};
  const restored=validateBackup(JSON.parse(serializeBackup(state)));
  expect(restored.profiles).toEqual(saved.profiles);expect(restored.activeProfile).toBe('p');expect(restored.templates).toEqual(state.templates);expect(restored.imports).toEqual(base.imports);expect(restored.phrases).toHaveLength(2);expect(restored.profileResumes).toEqual(state.profileResumes);expect(restored.cards[id].reps).toBe(card.reps);expect(restored.events).toEqual(state.events);
  expect(()=>validateBackup({...state,cards:{[taskId('p','999')]:card}})).toThrow();
  expect(()=>validateBackup({...state,profileResumes:{p:{...state.profileResumes.p,ids:[base.phrases[0].id],index:0}}})).toThrow();
 });
 it('rejects a missing source, invalid field roles and collisions, validates saved templates',()=>{
  const p=saveProfileDefinition(base,grammar,undefined,'p').profile;
  expect(()=>validateProfiles([p],{phrases:[]})).toThrow();
  expect(()=>validateProfiles([{...p,mapping:{...p.mapping,forms:'discard'}}],base)).toThrow();
  expect(()=>saveProfileDefinition({...base,phrases:[...base.phrases,{...base.phrases[0],id:taskId('p','0')}]},grammar,undefined,'p')).toThrow();
  expect(()=>validateTemplates([{format:'JSON',fields:doc.fields,mapping:{de:'de',ru:'ru'}}])).toThrow();
  expect(readSource(base,'base')?.records).toHaveLength(2);
 });
});
