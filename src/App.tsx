import React,{useEffect,useMemo,useState} from 'react';
import {FullscreenButton} from './components/FullscreenButton';
import Dexie from 'dexie';
import deck from './deck.json';
import {parse,type Phrase} from './lib/parser';
import {parseChunks,type Chunk} from './lib/chunks';
import {fresh,review,restore,queue,Rating,type Card} from './lib/fsrs';
import {validateBackup,serializeBackup} from './lib/backup';
import {AISettings} from './components/AISettings';
import {VoiceTrainer} from './components/VoiceTrainer';
import {TodayTab} from './tabs/TodayTab';
import {LibraryTab} from './tabs/LibraryTab';
import {ProgressTab} from './tabs/ProgressTab';
import {SettingsTab} from './tabs/SettingsTab';
import {TrainingTab} from './tabs/TrainingTab';
import {Navigation,type Tab} from './components/Navigation';
import type {AttemptDetails} from './lib/drill';
export type StudyEvent={id:string;at:number;ok:boolean;rating:number}&Partial<AttemptDetails>;
type Store={phrases:Phrase[];cards:Record<string,Card>;events:StudyEvent[];limits:number[];light:boolean};
const db=new Dexie('fluency-v1');
db.version(1).stores({state:'id'});
const defaults:Store={phrases:deck.map(c=>({...c,verb:'verb'in c?String(c.verb):c.tag,forms:'forms'in c?String(c.forms):''})),cards:{},events:[],limits:[10,100],light:false};
function readSpeed(){try{return localStorage.getItem('fluency-speed')||'.9'}catch{return '.9'}}
export function App(){
 const [s,S]=useState<Store>(defaults),[ready,R]=useState(false),[tab,T]=useState<Tab>('Сегодня'),[session,Q]=useState<Phrase[]>([]),[index,I]=useState(0),[message,M]=useState('');
 const [speed,Speed]=useState(()=>Math.max(.7,Math.min(1.2,Number(readSpeed())||.9)));
 useEffect(()=>{let alive=true;db.table('state').get('main').then(v=>{if(!alive)return;if(v)S({...v.value,phrases:[...defaults.phrases,...v.value.phrases.filter((p:Phrase)=>!defaults.phrases.some(x=>x.id===p.id))]});R(true)}).catch(()=>{if(alive)M('Не удалось открыть локальную базу. Данные не перезаписаны.')});return()=>{alive=false}},[]);
 useEffect(()=>{if(ready)db.table('state').put({id:'main',value:s}).catch(()=>M('Не удалось сохранить прогресс'))},[s,ready]);
 useEffect(()=>{document.documentElement.dataset.light=String(s.light);document.body.style.background='';document.body.style.color=''},[s.light]);
 const {newUsed,oldUsed}=useMemo(()=>{const seen=new Set<string>();let n=0,o=0;const day=new Date().toDateString();for(const e of s.events){const first=!seen.has(e.id);seen.add(e.id);if(new Date(e.at).toDateString()===day){if(first)n++;else o++}}return{newUsed:n,oldUsed:o}},[s.events]);
 const due=queue(s.phrases,s.cards,Math.max(0,s.limits[0]-newUsed),Math.max(0,s.limits[1]-oldUsed));
 function begin(list:Phrase[]){if(!list.length){M('Очередь пуста');return}Q(list);I(0);T('Тренировка');M('')}
 function speak(text:string){if(!('speechSynthesis'in window)){M('Озвучка недоступна');return}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='de-DE';u.rate=speed;speechSynthesis.speak(u)}
 function rate(g:Rating.Again|Rating.Hard|Rating.Good|Rating.Easy,errors:number,details?:AttemptDetails){const p=session[index];if(!p)return;S(v=>({...v,cards:{...v.cards,[p.id]:review(v.cards[p.id]?restore(v.cards[p.id]):fresh(),g)},events:[...v.events,{id:p.id,at:Date.now(),ok:errors===0&&g!==Rating.Again,rating:g,...details}]}));if(session[index+1])I(index+1);else T('Сегодня')}
 function add(cards:Chunk[]){const added=cards.map(c=>({...c,verb:c.tag,forms:''}));S(v=>({...v,phrases:[...v.phrases,...added]}));Q(v=>[...v,...added])}
 function exportData(){try{const json=serializeBackup(s);const a=document.createElement('a');const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));a.href=url;a.download='fluency-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);M('Резервная копия без настроек ИИ сохранена')}catch(e){M(String(e))}}
 async function load(file:File){try{const text=await file.text();if(file.name.toLowerCase().endsWith('.json')){const v=validateBackup(JSON.parse(text));S(v as unknown as Store);Q([]);I(0)}else{const items=text.includes('|')?parseChunks(text).map(c=>({...c,verb:c.tag,forms:''})):parse(text);S(v=>({...v,phrases:[...new Map([...v.phrases,...items].map(x=>[x.id,x])).values()]}))}M('Импорт завершён')}catch(e){M(String(e))}}
 return <main><header><div className="logo">D.</div><div><b>DEUTSCH</b><small>FLUENCY ENGINE / 01</small></div><button className="quiet" aria-label="Сменить тему" onClick={()=>S(v=>({...v,light:!v.light}))}>◐</button><FullscreenButton onError={M}/></header>
 {message&&<aside role="status">{message}<button onClick={()=>M('')}>Закрыть</button></aside>}
 {!ready?<p>Загрузка локальной базы…</p>:tab==='Сегодня'?<TodayTab newUsed={newUsed} oldUsed={oldUsed} limits={s.limits} total={s.phrases.length} answers={s.events.length} due={due.length} onStart={()=>begin(due)} onErrors={()=>{const last=new Map(s.events.map(e=>[e.id,e]));begin(s.phrases.filter(p=>last.get(p.id)?.ok===false))}}/>:tab==='Тренировка'&&session[index]?<TrainingTab phrase={session[index]} phrases={s.phrases} index={index} total={session.length} progress={s.cards[session[index].id]} events={s.events} speak={speak} onRate={rate} onAdd={add}/>:tab==='База'?<LibraryTab phrases={s.phrases} speak={speak}/>:tab==='Прогресс'?<ProgressTab phrases={s.phrases} onPractice={begin} events={s.events} learned={Object.keys(s.cards).length} total={s.phrases.length}/>:tab==='Голос'?<VoiceTrainer phrases={s.phrases}/>:tab==='Настройки ИИ'?<AISettings/>:<SettingsTab speed={speed} limits={s.limits} onSpeed={n=>{Speed(n);localStorage.setItem('fluency-speed',String(n))}} onLimit={(i,n)=>S(v=>({...v,limits:v.limits.map((x,j)=>j===i?n:x)}))} onSpeak={()=>speak('Kannst du mir kurz helfen?')} onExport={exportData} onImport={load}/>}
 <Navigation tab={tab} onChange={T}/></main>
}
