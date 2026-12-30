import {exportHelp,restoreHelp} from './lib/cardHelp';
import {mediaForCards} from './lib/importMedia';
import {LocalMedia} from './components/LocalMedia';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StudyControls, readPrefs, readSession, type StudyPrefs } from './components/StudyControls';
import { isAndroid,nano } from './lib/native';
import { isGerman } from './lib/cardStudio';
import { FullscreenButton } from './components/FullscreenButton';
import { practiceList, weakItems, histories, type Activity } from './lib/activities';
import { Practice } from './components/Practice';
import Dexie from 'dexie';
import deck from './deck.json';
import { normalize, type Phrase } from './lib/parser';
import { type Chunk } from './lib/chunks';
import { fresh, review, restore, queue, Rating, type Card } from './lib/fsrs';
import type {StudyModule} from './lib/structuredImport';
import {applyImport,makeImportPlan,undoImport,type ImportBatch,type ImportChange} from './lib/universalImport';
import type {ImportRequest} from './components/ImportWizard';
import {activeResume,currentProfile,profileCards,projectProfile,saveProfileDefinition,saveTemplate,updateProfilePrefs,withResume,type ProfileData,type ProfileDraft} from './lib/cardProfiles';
import {answer,emptyLeitner,ensureDaily,scopeKey,startSession,studyDay,type LearningMethod,type LeitnerState,type LeitnerConfig,type SessionMode} from './lib/leitner';
import {LeitnerHome,LeitnerTraining,LeitnerSettings} from './components/Leitner';
import { validateBackup, serializeBackup } from './lib/backup';
import { AISettings } from './components/AISettings';
import { VoiceTrainer } from './components/VoiceTrainer';
import { TodayTab } from './tabs/TodayTab';
import { LibraryTab } from './tabs/LibraryTab';
import { ProgressTab } from './tabs/ProgressTab';
import { SettingsTab } from './tabs/SettingsTab';
import { TrainingTab, initialMode } from './tabs/TrainingTab';
import { Navigation, type Tab } from './components/Navigation';
import type { Mode, AttemptDetails } from './lib/drill';
const ProfileManager=React.lazy(()=>import('./components/ProfileManager').then(m=>({default:m.ProfileManager})));
const ImportWizard=React.lazy(()=>import('./components/ImportWizard').then(m=>({default:m.ImportWizard})));
export type StudyEvent = { id: string; at: number; ok: boolean; rating: number } & Partial<AttemptDetails>;
type Store = ProfileData & {
  learningMethod?:LearningMethod;
  leitner?:LeitnerState;
  modules?: StudyModule[];
  baseKey?:string;
  imports?:ImportBatch[];
  lastImport?:{batchId:string;changes:ImportChange[]};
  phrases: Phrase[];
  cards: Record<string, Card>;
  events: StudyEvent[];
  limits: number[];
  light: boolean;
};
const baseParam = new URLSearchParams(window.location.search).get('base') || 'main';
const kern = baseParam === 'kern';
const moduleKey = baseParam.startsWith('module:') ? baseParam : '';
const stateKey = moduleKey || 'main';
const registry = new Dexie('fluency-v1');
registry.version(1).stores({state:'id'});
const db = kern ? new Dexie('fluency-kern-1000-v1') : registry;
db.version(1).stores({ state: 'id' });
const defaults: Store = {
  phrases: deck.map((c) => ({
    ...c,
    verb: 'verb' in c ? String(c.verb) : c.tag,
    forms: 'forms' in c ? String(c.forms) : '',
  })),
  cards: {},
  events: [],
  limits: [10, 100],
  light: false,
};
function readSpeed() {
  try {
    return localStorage.getItem('fluency-speed') || '.9';
  } catch {
    return '.9';
  }
}
export function App() {
  const [s, S] = useState<Store>(defaults),
    [ready, R] = useState(false),
    [tab, T] = useState<Tab>('Сегодня'),
    [session, Q] = useState<Phrase[]>([]),
    [index, I] = useState(0),
    [message, M] = useState('');
  const [mode,setMode]=useState(initialMode);
  function changeMode(m:Mode){setMode(m);try{localStorage.setItem('fluency-drill-mode',m)}catch{}}
  const [prefs,setPrefs]=useState<StudyPrefs>(readPrefs);
  const writes=useRef<Promise<unknown>>(Promise.resolve());
  const persisted=useRef<Store|null>(null);
  function persist(value:Store,restore=false){
    const task=writes.current.catch(()=>{}).then(()=>db.transaction('rw',db.table('state'),async()=>{const table=db.table('state');const stored=(await table.get(stateKey))?.value as Store|undefined;await table.put({id:stateKey,value:!restore&&stored?.leitner?{...value,leitner:stored.leitner}:value});}));
    writes.current=task;return task;
  }
  const [shared, setShared] = useState<{text?:string;image?:string;nonce:number}>();
  useEffect(()=>{if(!isAndroid())return;let alive=true;const take=()=>nano.consumeShared().then(v=>{if(alive&&(v.text||v.image)){setShared({...v,nonce:Date.now()});T('База')}}).catch(e=>{if(alive)M(String(e))});const listener=nano.addListener('shared',take).catch(()=>undefined);take();window.addEventListener('focus',take);document.addEventListener('visibilitychange',take);return()=>{alive=false;void listener.then(x=>x?.remove());window.removeEventListener('focus',take);document.removeEventListener('visibilitychange',take)}},[]);
  const [practice, setPractice] = useState<Activity | 'correction' | null>(null);
  const [last, setLast] = useState<{ n: number; correct: number }>();
  const [practiceCorrect, setPracticeCorrect] = useState(0);
  const [moduleIds,setModuleIds]=useState<string[]>([]);
  const [section,setSection]=useState('');
  const [importOpen,setImportOpen]=useState(false);
  const [profileOpen,setProfileOpen]=useState(false);
  const profile=currentProfile(s);
  const method=s.learningMethod||'hybrid';
  const generic=!!profile&&!profile.languageExercises;
  const classicOnly=generic||method==='classic';
  const projection=useMemo(()=>profile?projectProfile(s,profile):undefined,[profile,s.phrases,s.imports,s.modules]);
  const visible=projection?.cards||s.phrases;
  const media=useMemo(()=>mediaForCards(s.imports||[],profile),[s.imports,profile]);
  const viewIds=useMemo(()=>new Set(visible.map(p=>p.id)),[visible]);
  const viewEvents=useMemo(()=>s.events.filter(e=>viewIds.has(e.id)),[s.events,viewIds]);
  const viewCards=useMemo(()=>Object.fromEntries(Object.entries(s.cards).filter(([id])=>viewIds.has(id))),[s.cards,viewIds]);
  const history=useMemo(()=>histories(viewEvents),[viewEvents]);
  const currentResume=activeResume(s);
  const currentBase=moduleKey||(kern?'kern':'main');
  const sectionFilters=useMemo(()=>{
    const native=(moduleKey&&!profile?s.modules?.[0]?.filters||[]:[]).map(f=>({id:f.id,label:f.label,collection:s.modules![0].module_id+' · '+f.label}));
    const names=new Set(native.map(f=>f.collection));
    for(const p of visible)for(const c of p.collections||[])if(c!==moduleKey.slice(7)&&!names.has(c)){names.add(c);native.push({id:'collection:'+c,label:c,collection:c});}
    return native;
  },[visible,s.modules,profile]);
  const selectedFilter=sectionFilters.find(f=>f.id===section);
  const studyPhrases=selectedFilter?visible.filter(p=>p.collections?.includes(selectedFilter.collection)):visible;
  async function refreshModules(){const keys=await registry.table('state').toCollection().primaryKeys();setModuleIds(keys.filter((k):k is string=>typeof k==='string'&&k.startsWith('module:')));}
  async function switchBase(key:string){try{await persist(s);window.speechSynthesis?.cancel();window.location.href=import.meta.env.BASE_URL+(key==='main'?'':'?base='+encodeURIComponent(key));}catch(e){M(String(e));}}

  const active = studyPhrases.filter(p=>!p.archived);
  const german = generic?[]:active.filter(isGerman);
  const leitnerScope=scopeKey(profile?.id);
  const [clock,setClock]=useState(()=>new Date());
  const [leitnerBusy,setLeitnerBusy]=useState(false);
  const leitnerLock=useRef(false);
  const allLeitnerIds=useMemo(()=>visible.filter(p=>!p.archived).map(p=>p.id),[visible]);
  const leitnerDay=s.leitner?studyDay(s.leitner.config.zone,clock):'';
  const leitner=useMemo(()=>s.leitner&&method==='leitner'?ensureDaily(s.leitner,leitnerScope,allLeitnerIds,leitnerDay):s.leitner,[s.leitner,method,leitnerScope,allLeitnerIds,leitnerDay]);
  useEffect(()=>{
    if(method!=='leitner')return;
    const tick=()=>setClock(new Date());tick();
    const timer=window.setInterval(tick,15000);window.addEventListener('focus',tick);document.addEventListener('visibilitychange',tick);
    return()=>{clearInterval(timer);window.removeEventListener('focus',tick);document.removeEventListener('visibilitychange',tick)};
  },[method]);
  useEffect(()=>{if(ready&&method==='leitner'&&leitner&&leitner!==s.leitner&&!leitnerLock.current)void mutateLeitner(l=>l)},[ready,method,leitner,s.leitner]);
  async function mutateLeitner(change:(l:LeitnerState,day:string)=>LeitnerState){
    if(leitnerLock.current)return;leitnerLock.current=true;setLeitnerBusy(true);
    try{
      await writes.current;
      const next=await db.transaction('rw',db.table('state'),async()=>{
        const table=db.table('state'),value=((await table.get(stateKey))?.value||s) as Store;
        const state=value.leitner||emptyLeitner(),day=studyDay(state.config.zone);
        const prepared=ensureDaily(state,leitnerScope,profileCards(value).filter(p=>!p.archived).map(p=>p.id),day);
        const result={...value,leitner:change(prepared,day)};
        await table.put({id:stateKey,value:result});return result;
      });
      setClock(new Date());persisted.current=next;S(next);return true;
    }catch(e){M(String(e));return false;}finally{leitnerLock.current=false;setLeitnerBusy(false)}
  }
  async function changeLearningMethod(m:LearningMethod){
    if(leitnerLock.current)return;
    const next={...s,learningMethod:m,...(m==='leitner'?{leitner:s.leitner||emptyLeitner()}:{})};
    try{await persist(next);persisted.current=next;S(next);restoreSession(next);T('Сегодня');window.speechSynthesis?.cancel();}catch(e){M(String(e))}
  }
  async function beginLeitner(mode:SessionMode,list=active){
    if(await mutateLeitner(l=>startSession(l,leitnerScope,mode,selectedFilter||list!==active?list.map(p=>p.id):undefined))){T('Тренировка');window.scrollTo(0,0);}
  }
  const failed = active.filter((p) => history.get(p.id)?.at(-1)?.ok === false);
  const [speed, Speed] = useState(() => Math.max(0.7, Math.min(1.2, Number(readSpeed()) || 0.9)));
  function restoreSession(value:Store){
    const saved=readSession(activeResume(value),profileCards(value));
    Q(saved?.list||[]);I(saved?.index||0);setPractice(saved?.kind||null);setPracticeCorrect(saved?.correct||0);setLast(undefined);
  }
  async function switchProfile(id:string){
    if(id&&!s.profiles?.some(p=>p.id===id))throw Error('Профиль не найден');
    const next={...s,activeProfile:id};
    await persist(next);persisted.current=next;S(next);
    window.speechSynthesis?.cancel();setSection('');restoreSession(next);T('Сегодня');M('');
  }
  async function saveProfile(draft:ProfileDraft,editing?:string){
    await writes.current;
    const result=await db.transaction('rw',db.table('state'),async()=>{
      const table=db.table('state'),value=((await table.get(stateKey))?.value||s) as Store;
      if(editing&&JSON.stringify(value.profiles?.find(p=>p.id===editing))!==JSON.stringify(s.profiles?.find(p=>p.id===editing)))throw Error('Профиль изменён; откройте его заново');
      const saved=saveProfileDefinition(value,draft,editing,crypto.randomUUID());
      const next:Store={...value,profiles:saved.profiles,activeProfile:saved.profile.id};
      await table.put({id:stateKey,value:next});return {next,saved};
    });
    persisted.current=result.next;S(result.next);setSection('');restoreSession(result.next);T('Сегодня');
    M('Профиль сохранён · '+result.saved.valid+' заданий'+(result.saved.invalid?', пропущено неполных '+result.saved.invalid:'')+(editing&&result.saved.newIdentity?' · прежний профиль сохранён':''));
  }
  async function saveLibrary(items:Phrase[],bulk=false){
    let next:Store;
    if(profile){
      const updated=updateProfilePrefs(s,profile,items);
      next={...s,profiles:s.profiles!.map(p=>p.id===profile.id?updated:p)};
    }else{
      const changed=new Map(items.map(p=>[p.id,p]));
      const phrases=s.phrases.map(p=>changed.get(p.id)||p);
      if(!bulk){const ids=new Set(s.phrases.map(p=>p.id));phrases.push(...items.filter(p=>!ids.has(p.id)));}
      next={...s,phrases};
    }
    await persist(next);persisted.current=next;S(next);
  }
  useEffect(() => {
    let alive = true;
    async function openBase() {
      // Move legacy imported modules atomically within the original IndexedDB.
      await registry.transaction('rw',registry.table('state'),async()=>{
        const table=registry.table('state');
        const legacy=await table.get('main');
        if(!legacy?.value?.modules?.length)return;
        const old:Store=legacy.value;
        const moved=new Set<string>();
        for(const m of old.modules||[]){
          const key='module:'+m.module_id;
          const phrases=old.phrases.filter(p=>p.moduleId===m.module_id);
          const ids=new Set(phrases.map(p=>p.id));ids.forEach(id=>moved.add(id));
          if(await table.get(key))throw Error('Конфликт переноса базы '+m.module_id);
          const resume=old.resume?.ids.every(id=>ids.has(id))?old.resume:undefined;
          await table.put({id:key,value:{...old,modules:[m],phrases,cards:Object.fromEntries(Object.entries(old.cards).filter(([id])=>ids.has(id))),events:old.events.filter(e=>ids.has(e.id)),resume}});
        }
        await table.put({id:'main',value:{...old,modules:[],phrases:old.phrases.filter(p=>!moved.has(p.id)),cards:Object.fromEntries(Object.entries(old.cards).filter(([id])=>!moved.has(id))),events:old.events.filter(e=>!moved.has(e.id)),resume:old.resume?.ids.some(id=>moved.has(id))?undefined:old.resume}});
      });
      await refreshModules();
      const v = await db.table('state').get(stateKey);
      if(moduleKey&&!v)throw Error('Учебная база не найдена');
      let initial = moduleKey ? {...defaults,phrases:[]} : defaults;
      if (kern) {
        const response = await fetch(import.meta.env.BASE_URL + 'Kern-1000.json');
        if (!response.ok) throw Error('Kern-1000: HTTP ' + response.status);
        const phrases: Phrase[] = await response.json();
        if (!Array.isArray(phrases) || !phrases.length || phrases.some(p => !p.id?.startsWith('kern-') || !p.de || !p.ru) || new Set(phrases.map(p=>p.id)).size !== phrases.length) throw Error('Некорректная база Kern-1000');
        initial = {...defaults, phrases};
      }
      return {v, initial};
    }
    openBase()
      .then(({v, initial}) => {
        if (!alive) return;
        const loaded:Store=v?{...v.value,phrases:[...new Map<string,Phrase>([...initial.phrases,...v.value.phrases].map((p:Phrase)=>[p.id,p])).values()]}:initial;
        S(loaded);restoreSession(loaded);
        R(true);
      })
      .catch(() => {
        if (alive) M('Не удалось открыть локальную базу. Данные не перезаписаны.');
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (ready && persisted.current!==s)
      persist(s).catch(() => M('Не удалось сохранить прогресс'));
  }, [s, ready]);
  useEffect(() => {
    document.documentElement.dataset.light = String(s.light);
    document.body.style.background = '';
    document.body.style.color = '';
  }, [s.light]);
  const { newUsed, oldUsed } = useMemo(() => {
    const seen = new Set<string>();
    let n = 0,
      o = 0;
    const day = new Date().toDateString();
    for (const e of viewEvents) {
      if (e.practice) continue;
      const first = !seen.has(e.id);
      seen.add(e.id);
      if (new Date(e.at).toDateString() === day) {
        if (first) n++;
        else o++;
      }
    }
    return { newUsed: n, oldUsed: o };
  }, [viewEvents]);
  const due = method==='leitner'?[]:queue(
    active,
    viewCards,
    Math.max(0, s.limits[0] - newUsed),
    Math.max(0, s.limits[1] - oldUsed),
  );
  function begin(list: Phrase[], kind: Activity | 'correction' | null = null) {
    if (!list.length) {
      M(
        kind
          ? 'Нет подходящих карточек для этого упражнения.'
          : 'Очередь пуста. Можно выбрать дополнительную практику.',
      );
      return;
    }
    S(v=>withResume(v,{ids:list.map(p=>p.id),index:0,kind,correct:0}));
    setPractice(kind);
    setLast(undefined);
    setPracticeCorrect(0);
    Q(list);
    I(0);
    T('Тренировка');
    M('');
    window.scrollTo(0, 0);
  }
  function practiceResult(details: AttemptDetails) {
    const p = session[index];
    if (!p || !practice) return;
    M((v) => (v.startsWith('Озвучка недоступна') ? '' : v));
    const ok = details.errors === 0,
      correct = practiceCorrect + Number(ok);
    S((v) => ({
      ...withResume(v,session[index+1]?{ids:session.map(p=>p.id),index:index+1,kind:practice,correct}:undefined),
      events: [
        ...v.events,
        { ...details, practice: true, id: p.id, at: Date.now(), ok, rating: !ok ? 1 : details.hints ? 2 : 3 },
      ],
    }));
    setPracticeCorrect(correct);
    if (session[index + 1]) I(index + 1);
    else {
      setLast({ n: session.length, correct });
      T('Сегодня');
    }
    window.scrollTo(0, 0);
  }
  function speak(text: string, lang = 'de-DE') {
    if (!('speechSynthesis' in window)) {
      M('Озвучка недоступна');
      return;
    }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = speed;
    u.onerror = (e) => {
      if (!['interrupted', 'canceled'].includes(e.error))
        M('Озвучка недоступна. Проверь голос для выбранного языка на устройстве.');
    };
    speechSynthesis.speak(u);
  }
  function rate(
    g: Rating.Again | Rating.Hard | Rating.Good | Rating.Easy,
    errors: number,
    details?: AttemptDetails,
  ) {
    const p = session[index];
    if (!p) return;
    window.scrollTo(0, 0);
    S((v) => ({
      ...withResume(v,session[index+1]?{ids:session.map(p=>p.id),index:index+1,kind:practice,correct:0}:undefined),
      cards: { ...v.cards, [p.id]: review(v.cards[p.id] ? restore(v.cards[p.id]) : fresh(), g) },
      events: [
        ...v.events,
        { id: p.id, at: Date.now(), ok: errors === 0 && g !== Rating.Again, rating: g, ...details },
      ],
    }));
    if (session[index + 1]) I(index + 1);
    else T('Сегодня');
  }
  function add(cards: Chunk[], destination: 'now'|'end'|'library' = 'end') {
    if(profile)return 0;
    const seen = new Set(s.phrases.map(p=>normalize(p.de.replace('|',' '))));
    const ids = new Set(s.phrases.map(p=>p.id));
    const added = cards.filter(c=>{
      const key=normalize(c.de.replace('|',' '));
      if(!key||seen.has(key)||ids.has(c.id)) return false;
      seen.add(key); ids.add(c.id); return true;
    }).map(c=>({...c,verb:c.tag,forms:''}));
    if(!added.length) return 0;
    const next = destination==='now' ? [...session.slice(0,index),...added,...session.slice(index)] : [...session,...added];
    S(v=>({...withResume(v,destination==='library'?activeResume(v):{ids:next.map(p=>p.id),index,kind:practice,correct:practiceCorrect}),phrases:[...v.phrases,...added]}));
    if(destination!=='library') Q(next);
    return added.length;
  }
  async function exportData() {
    try {
      const json = serializeBackup({...s,cardHelp:await exportHelp(currentBase)});
      if(isAndroid()){await nano.saveBackup({json});M('Резервная копия без настроек ИИ сохранена');return;}
      const a = document.createElement('a');
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.href = url;
      a.download = moduleKey ? encodeURIComponent(moduleKey)+'-backup.json' : kern ? 'kern-1000-backup.json' : 'fluency-backup.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      M('Резервная копия без настроек ИИ сохранена');
    } catch (e) {
      M(String(e));
    }
  }
  async function targetDb(key:string){
    if(key===currentBase)return {targetDb:db,key:stateKey,initial:s};
    if(key==='kern'){
      const targetDb=new Dexie('fluency-kern-1000-v1');targetDb.version(1).stores({state:'id'});
      const stored=await targetDb.table('state').get('main');
      if(stored)return {targetDb,key:'main',initial:stored.value as Store};
      const response=await fetch(import.meta.env.BASE_URL+'Kern-1000.json');
      if(!response.ok){targetDb.close();throw Error('Kern-1000 недоступна');}
      const phrases:Phrase[]=await response.json();if(!Array.isArray(phrases)||!phrases.length||phrases.some(p=>!p.id?.startsWith('kern-')||!p.de||!p.ru)){targetDb.close();throw Error('Некорректная Kern-1000');}
      return {targetDb,key:'main',initial:{...defaults,phrases}};
    }
    const raw=await registry.table('state').get(key);
    if(key!=='main'&&!raw)throw Error('Учебная база не найдена');
    return {targetDb:registry,key,initial:(raw?.value||defaults) as Store};
  }
  async function readImportTarget(target:string){
    if(target===currentBase)return s.phrases;
    const t=await targetDb(target);try{return t.initial.phrases;}finally{if(t.targetDb!==registry&&t.targetDb!==db)t.targetDb.close();}
  }
  async function commitImport(r:ImportRequest){
    const target=r.target==='new'?'module:'+r.name:r.target;
    if(r.target==='new'&&(!r.name||r.name.length>100||/[\u0000-\u001f]/.test(r.name)))throw Error('Некорректное название базы');
    if(target===currentBase)await writes.current;
    const t=r.target==='new'?{targetDb:registry,key:target,initial:{...defaults,phrases:[],baseKey:target}}:await targetDb(target);
    try{
      const next=await t.targetDb.transaction('rw',t.targetDb.table('state'),async()=>{
        const table=t.targetDb.table('state'),prior=await table.get(t.key);
        if(r.target==='new'&&prior)throw Error('База с таким названием уже существует. Выберите её.');
        if(r.target!=='new'&&target.startsWith('module:')&&!prior)throw Error('База больше не существует');
        const value=(prior?.value||t.initial) as Store;
        const plan=makeImportPlan(r.doc,r.mapping,value.phrases,r.policy,r.section,r.plan.batch.id,r.plan.batch.createdAt);
        if(JSON.stringify(plan.changes)!==JSON.stringify(r.plan.changes)||JSON.stringify(plan.batch.links)!==JSON.stringify(r.plan.batch.links))throw Error('База изменилась после предпросмотра; проверьте импорт заново');
        if(!plan.batch.links.length)throw Error('Нет пригодных записей');
        const next:Store={...value,baseKey:target,phrases:applyImport(value.phrases,plan),imports:[...(value.imports||[]),plan.batch],lastImport:{batchId:plan.batch.id,changes:plan.changes},...(r.saveTemplate?{templates:saveTemplate(value.templates,{format:r.doc.format,fields:r.doc.fields,mapping:r.mapping})}:{})};
        await table.put({id:t.key,value:next});return next;
      });
      if(target===currentBase){persisted.current=next;S(next);restoreSession(next);}
      await refreshModules();M('Импорт завершён: '+r.plan.added+' новых, '+r.plan.updated+' обновлённых, '+r.plan.invalid+' некорректных записей');
    }finally{if(t.targetDb!==db&&t.targetDb!==registry)t.targetDb.close();}
  }
  async function cancelImport(){
    if(!s.lastImport)return;
    if(!window.confirm('Отменить последний импорт в текущей базе? Прогресс до импорта будет сохранён.'))return;
    try{
      await writes.current;
      const next=await db.transaction('rw',db.table('state'),async()=>{
        const table=db.table('state'),value=(await table.get(stateKey))?.value as Store;
        const last=value?.lastImport;if(!last||last.batchId!==s.lastImport?.batchId)throw Error('Импорт изменён');
        if(value.profiles?.some(p=>p.source==='batch:'+last.batchId))throw Error('Исходные данные используются учебным профилем; отмена импорта небезопасна');
        const protectedIds=new Set([...Object.keys(value.cards),...Object.keys(value.leitner?.cards||{}),...value.events.map(e=>e.id),...(value.resume?.ids||[]),...Object.values(value.profileResumes||{}).flatMap(q=>q.ids)]);
        for(const p of value.profiles||[])if(p.source==='base'){
          const prefix='profile:'+p.id+':';
          for(const id of [...protectedIds,...Object.keys(p.prefs||{})])if(id.startsWith(prefix))protectedIds.add(id.slice(prefix.length));
        }
        const out={...value,phrases:undoImport(value.phrases,last.changes,protectedIds),imports:(value.imports||[]).filter(b=>b.id!==last.batchId),lastImport:undefined};
        if(out.leitner){const valid=new Set(out.phrases.map(p=>p.id));const scopes=Object.fromEntries(Object.entries(out.leitner.queues).map(([key,q])=>{const allowed=key==='base'?valid:new Set(profileCards({...out,activeProfile:key.slice(8)}).map(p=>p.id));return [key,{...q,pending:q.pending.filter(id=>allowed.has(id)),session:q.session?{...q.session,ids:q.session.ids?.filter(id=>allowed.has(id))}:undefined}]}));out.leitner={...out.leitner,queues:scopes};}
        await table.put({id:stateKey,value:out});return out;
      });
      persisted.current=next;S(next);restoreSession(next);M('Последний импорт отменён');
    }catch(e){M(String(e));}
  }
  async function load(file: File) {
    try {
      if(file.size>64*1024*1024)throw Error('Резервная копия больше 64 МиБ');
      const v=validateBackup(JSON.parse(await file.text()));
      if(v.modules&&v.modules.length>1)throw Error('Сначала восстановите старую многомодульную копию в отдельном профиле');
      const backupBase=v.baseKey||(v.modules?.length?'module:'+v.modules[0].module_id:v.phrases.some(p=>String(p.id).startsWith('kern-'))?'kern':'main');
      if(backupBase!==currentBase){
        if(!backupBase.startsWith('module:')||await registry.table('state').get(backupBase))throw Error('Откройте соответствующую учебную базу для восстановления');
        if(!window.confirm('Создать отдельную базу из резервной копии: '+backupBase.slice(7)+'?'))return;
        await registry.transaction('rw',registry.table('state'),async()=>{
          const table=registry.table('state');if(await table.get(backupBase))throw Error('База уже существует');
          await table.add({id:backupBase,value:{...v,baseKey:backupBase}});
        });
        if(v.cardHelp)await restoreHelp(backupBase,v.cardHelp);await refreshModules();M('Самостоятельная база восстановлена');return;
      }
      if(!window.confirm('Заменить текущую базу и её прогресс данными резервной копии?'))return;
      const next=v as unknown as Store;await persist(next,true);if(v.cardHelp)await restoreHelp(currentBase,v.cardHelp);persisted.current=next;S(next);setSection('');restoreSession(next);M('Резервная копия восстановлена');
    } catch (e) {M(String(e));}
  }
  return (
    <main className={`study-shell ${prefs.compact?'study-compact':''} ${prefs.focus&&tab==='Тренировка'?'study-focus':''} hand-${prefs.hand}`} style={{fontSize:`${prefs.font}%`}}>
      <header className="trainer-header">
        <div style={{display:'flex',alignItems:'center',gap:6,minWidth:0}}>
        <div className="logo">D.</div>
        <div>
          <b>DEUTSCH</b>
          <small>Fluency</small>
        </div>
        </div>
        {!isAndroid()&&tab==='Тренировка'?<button aria-label="Пауза" title="Пауза" className="trainer-pause" onClick={()=>{window.speechSynthesis?.cancel();T('Сегодня')}}><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="3" width="5" height="18" rx="1"/><rect x="14" y="3" width="5" height="18" rx="1"/></svg></button>:<span/>}
        <div style={{display:'flex',justifyContent:'flex-end',alignItems:'center',gap:4}}>
        <button
          className="quiet"
          aria-label="Сменить тему"
          onClick={() => S((v) => ({ ...v, light: !v.light }))}
        >
          ◐
        </button>
        <FullscreenButton onError={M} />
{!isAndroid()&&<StudyControls hideDrillMode={method!=='hybrid'||generic} mode={mode} onMode={changeMode} prefs={prefs} onChange={setPrefs} training={tab==='Тренировка'} onPause={()=>{window.speechSynthesis?.cancel();T('Сегодня')}}/>}
        </div>
      </header>
      {message && (
        <aside role="status">
          {message}
          <button aria-label="Закрыть уведомление" onClick={() => M('')}>
            ×
          </button>
        </aside>
      )}
      {ready&&tab!=='Тренировка'&&<label>Учебная база<select aria-label="Учебная база" value={moduleKey|| (kern?'kern':'main')} onChange={e=>void switchBase(e.target.value)}><option value="main">Основная база</option><option value="kern">Kern-1000</option>{moduleIds.map(k=><option key={k} value={k}>{k.slice(7)}</option>)}</select></label>}
      {ready&&!!s.profiles?.length&&<label>Учебный профиль<select aria-label="Учебный профиль" value={profile?.id||''} onChange={e=>void switchProfile(e.target.value).catch(err=>M(String(err)))}><option value="">Основной профиль</option>{s.profiles.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      {!ready ? (
        <p>Загрузка локальной базы…</p>
      ) : tab === 'Сегодня' ? (
        <>
        {(moduleKey||sectionFilters.length>0)&&<section className="card"><h2>{s.modules?.[0]?.module_id||(moduleKey?moduleKey.slice(7):kern?'Kern-1000':'Основная база')} · {visible.length}</h2><label>Учебный раздел<select aria-label="Учебный раздел" value={section} onChange={e=>setSection(e.target.value)}><option value="">Все разделы · {visible.length}</option>{sectionFilters.map(f=><option key={f.id} value={f.id}>{f.label} · {visible.filter(p=>p.collections?.includes(f.collection)).length}</option>)}</select></label></section>}
        {method==='leitner'&&leitner?<LeitnerHome state={leitner} scope={leitnerScope} day={leitnerDay} phrases={active} busy={leitnerBusy} onStart={m=>void beginLeitner(m)} onResume={()=>T('Тренировка')}/>:<>
        {currentResume&&session[index]&&(!classicOnly||!currentResume.kind||currentResume.kind==='correction')&&<button onClick={()=>T('Тренировка')}>Продолжить тренировку · {index+1}/{session.length}</button>}
        <TodayTab
          key={profile?.id||'base'}
          classicOnly={classicOnly}
          newUsed={newUsed}
          oldUsed={oldUsed}
          limits={s.limits}
          total={studyPhrases.length}
          answers={viewEvents.length}
          due={due.length}
          onStart={() => begin(due)}
          last={last}
          weak={failed.length}
          onErrors={() =>
            failed.length ? begin(failed, 'correction') : M('Нет карточек с ошибкой в последнем ответе.')
          }
          onFree={() => T('Голос')}
          onPractice={(kind) => {
            const list =
              kind === 'repair' ? weakItems(german, viewEvents, viewCards).map((x) => x.p) : german;
            begin(practiceList(list, viewEvents, kind, viewCards), kind);
          }}
        />
        </>}
        </>
      ) : tab === 'Тренировка' && method==='leitner' && leitner ? (
        <LeitnerTraining base={currentBase} state={leitner} scope={leitnerScope} day={leitnerDay} phrases={visible} generic={generic} media={(id,side)=><LocalMedia items={media.get(id)} side={side} reverse={!generic}/>} busy={leitnerBusy} speak={speak} onAnswer={(id,a,kind)=>void mutateLeitner((l,day)=>answer(l,leitnerScope,day,id,a,kind))} onHome={()=>T('Сегодня')} onActive={()=>void changeLearningMethod('classic')}/>
      ) : tab === 'Тренировка' && session[index] ? (
        practice && practice !== 'correction' ? (
          <>
            <div className="session-meter">
              <span>
                {index + 1} / {session.length}
              </span>
              <progress max={session.length} value={index + 1} />
              <span>Практика</span>
            </div>
            <Practice
              key={session[index].id}
              previous={index ? viewEvents.at(-1)?.activity : undefined}
              phrase={session[index]}
              history={history.get(session[index].id) || []}
              kind={practice}
              index={index}
              last={index + 1 === session.length}
              pool={german}
              speak={speak}
              onFinish={practiceResult}
            />
          </>
        ) : (
          <TrainingTab
            classicOnly={classicOnly}
            media={media.get(session[index].id)}
            fixedDirection={!!profile}
            mode={mode}
            correction={practice === 'correction' ? practiceResult : undefined}
            phrase={session[index]}
            phrases={german}
            index={index}
            total={session.length}
            progress={s.cards[session[index].id]}
            events={viewEvents}
            speak={speak}
            onRate={rate}
            onAdd={profile||method!=='hybrid'?undefined:add}
          />
        )
      ) : tab === 'База' ? (
        <>

        <LibraryTab leitner={method==='leitner'} media={media} imports={profile?[]:s.imports||[]} modules={s.modules||[]} derived={!!profile} sourceRows={projection?.sourceRows} sourceLookup={projection?.lookup} cards={viewCards} events={viewEvents} onBulk={items=>saveLibrary(items,true)} key={(profile?.id||'base')+':'+(shared?.nonce||'library')} shared={profile?undefined:shared} onSharedConsumed={()=>setShared(undefined)} phrases={visible} speak={speak} onSave={p=>saveLibrary([p])} onStudy={list=>method==='leitner'?void beginLeitner('all',list):begin(queue(list,viewCards,Math.max(0,s.limits[0]-newUsed),Math.max(0,s.limits[1]-oldUsed)))} />
        </>
      ) : tab === 'Прогресс' ? (
        method==='leitner'&&leitner?<LeitnerHome state={leitner} scope={leitnerScope} day={leitnerDay} phrases={active} statsOnly onStart={()=>{}} onResume={()=>{}}/>:<ProgressTab
          generic={classicOnly}
          cards={viewCards}
          phrases={visible}
          onPractice={(list) => begin(list.filter(p=>!p.archived&&(classicOnly||isGerman(p))), classicOnly?'correction':'repair')}
          events={viewEvents}
          learned={Object.keys(viewCards).length}
          total={visible.length}
        />
      ) : tab === 'Голос' ? (
        generic?<p>Для разговорной практики выберите основной или языковой профиль.</p>:<VoiceTrainer phrases={german} />
      ) : tab === 'Настройки ИИ' ? (
        <AISettings />
      ) : (
        profileOpen?<React.Suspense fallback={<p>Загрузка профилей…</p>}><ProfileManager data={s} onSave={saveProfile} onSelect={switchProfile} onClose={()=>setProfileOpen(false)}/></React.Suspense>:importOpen?<React.Suspense fallback={<p>Загрузка мастера импорта…</p>}><ImportWizard current={currentBase} templates={s.templates} targets={[{key:'main',label:'Основная база'},{key:'kern',label:'Kern-1000'},...moduleIds.map(key=>({key,label:key.slice(7)}))]} onReadTarget={readImportTarget} onCommit={commitImport} onClose={()=>setImportOpen(false)}/></React.Suspense>:<SettingsTab
          method={method}
          onMethod={m=>void changeLearningMethod(m)}
          methodSettings={method==='leitner'&&s.leitner?<LeitnerSettings key={leitnerScope} config={s.leitner.config} onSave={(config:LeitnerConfig)=>void mutateLeitner(l=>({...l,config}))}/>:undefined}
          speed={speed}
          limits={s.limits}
          onSpeed={(n) => {
            Speed(n);
            localStorage.setItem('fluency-speed', String(n));
          }}
          onLimit={(i, n) => S((v) => ({ ...v, limits: v.limits.map((x, j) => (j === i ? n : x)) }))}
          onSpeak={() => speak('Kannst du mir kurz helfen?')}
          onExport={exportData}
          onImport={load}
          onProfiles={()=>{setImportOpen(false);setProfileOpen(true)}}
          onImportWizard={()=>{setProfileOpen(false);setImportOpen(true)}}
          onUndo={s.lastImport?()=>void cancelImport():undefined}
        />
      )}
      <Navigation
        tab={tab}
        onChange={(next) => {
          window.speechSynthesis?.cancel();
          window.scrollTo(0, 0);
          T(next);
        }}
      />
    </main>
  );
}
