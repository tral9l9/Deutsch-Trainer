import React,{useState,useEffect} from 'react';
import {available,nextTask,standardIntervals,validateConfig,type LeitnerConfig,type LeitnerState,type SessionMode} from '../lib/leitner';
import type {Phrase} from '../lib/parser';
import {ask,readEngine,readKeys} from '../lib/aiRouter';
export function LeitnerSettings({config,onSave}:{config:LeitnerConfig;onSave:(c:LeitnerConfig)=>void}){
 const [draft,D]=useState(config),[error,E]=useState('');
 const number=(key:'newLimit'|'reviewLimit'|'totalLimit'|'control',label:string)=><label>{label}<input type="number" min={0} max={key==='control'?3650:30000} value={draft[key]} onChange={e=>D({...draft,[key]:Number(e.target.value)})}/></label>;
 return <section className="card"><h3>Настройки Лейтнера</h3><small>Учебный день: {config.zone}. Часовой пояс закреплён для сохранения расписания при поездках.</small>
 {number('newLimit','Новых в день')}{number('reviewLimit','Повторений в день')}{number('totalLimit','Общий дневной лимит')}
 <label><input type="checkbox" checked={draft.adaptive} onChange={e=>D({...draft,adaptive:e.target.checked})}/> Уменьшать число новых при накоплении повторений</label>
 <label>Закрепление в первый день<select value={draft.extraMode} onChange={e=>D({...draft,extraMode:e.target.value as LeitnerConfig['extraMode']})}><option value="ask">Спрашивать каждый раз</option><option value="always">Автоматически добавлять в конец занятия</option><option value="off">Отключить</option></select></label>
 <h4>Интервалы, дни</h4><div className="leitner-grid">{draft.intervals.map((n,i)=><label key={i}>Отсек {i+2}<input aria-label={'Интервал отсека '+(i+2)} type="number" min="1" max="3650" disabled={i===0} value={n} onChange={e=>D({...draft,intervals:draft.intervals.map((v,j)=>j===i?Number(e.target.value):v)})}/></label>)}</div>
 {number('control','Долгосрочный контроль, дни')}
 <p>Первое повторение всегда завтра. Новые интервалы применяются только после очередного ответа; текущие даты не меняются.</p>
 <div className="tool-row"><button onClick={()=>D({...draft,intervals:[...standardIntervals],control:90})}>Стандартные интервалы</button><button className="primary" onClick={()=>{try{onSave(validateConfig(draft));E('')}catch(e){E(String(e))}}}>Сохранить настройки Лейтнера</button></div>{error&&<p role="alert">{error}</p>}</section>;
}
type Common={state:LeitnerState;scope:string;day:string;phrases:Phrase[]};
export function LeitnerHome({state,scope,day,phrases,onStart,onResume,statsOnly=false,busy=false}:{onStart:(mode:SessionMode)=>void;onResume:()=>void;statsOnly?:boolean;busy?:boolean}&Common){
 const [box,B]=useState<number>();const q=state.queues[scope],ids=phrases.map(p=>p.id),set=new Set(ids);
 const buckets=Array.from({length:7},(_,i)=>phrases.filter(p=>(state.cards[p.id]?.box||1)===i+1));
 const learned=phrases.filter(p=>state.cards[p.id]),returned=buckets[0].filter(p=>state.cards[p.id]),newCount=buckets[0].length-returned.length;
 const overdue=learned.filter(p=>state.cards[p.id].due<day).length;
 const today=learned.filter(p=>state.cards[p.id].due===day&&state.cards[p.id].lastDay<day).length;
 const totalExtra=learned.reduce((n,p)=>n+state.cards[p.id].extras,0),success=learned.reduce((n,p)=>n+state.cards[p.id].successes,0),errors=learned.reduce((n,p)=>n+state.cards[p.id].errors,0);
 const ready=q?.day===day,remaining=ready?available(state,q,'all',ids).length:0,extras=ready?q.extras.filter(id=>set.has(id)).length:0,offers=ready?q.offers.filter(id=>set.has(id)).length:0;
 const newAvailable=ready?available(state,q,'new',ids).length:0,reviewAvailable=ready?available(state,q,'reviews',ids).length:0;
 return <section className="today"><h1>{statsOnly?'Прогресс Лейтнера':'Лейтнер'}</h1><small>Учебный день {day} · {state.config.zone}</small>
 <section className="daily"><h2>Сегодня доступно: {remaining}</h2><p>Новые: {newCount} · сегодня: {today} · просрочено: {overdue} · возвращено: {returned.length}</p><p>Доступные новые: {newAvailable} · повторения: {reviewAvailable} · закрепления: {extras}</p><progress max={Math.max(1,phrases.length)} value={learned.length}/><p>Знакомство: {learned.length} / {phrases.length} · верно: {success} · ошибок: {errors} · дополнительных: {totalExtra}</p>{ready&&<p>Сегодня выполнено: {q.newDone} новых, {q.reviewDone} повторений (весь профиль)</p>}</section>
 <h2>Виртуальная коробка</h2><div className="leitner-grid">{buckets.map((list,i)=><button key={i} aria-pressed={box===i+1} onClick={()=>B(box===i+1?undefined:i+1)}><b>Отсек {i+1}</b><strong>{list.length}</strong><small>{i?state.config.intervals[i-1]+' дн.':'Знакомство'}</small></button>)}</div>
 <button onClick={()=>B(box===0?undefined:0)}>Просмотреть коробку</button>
 {box!==undefined&&<section className="card"><h3>{box?'Отсек '+box:'Все отсеки'} — просмотр без изменения расписания</h3><ul className="leitner-list">{(box?buckets[box-1]:phrases).map(p=><li key={p.id}><b>{p.de.replace('|',' ')}</b> — {p.ru.replace('|',' ')}<small>{state.cards[p.id]?' · '+state.cards[p.id].due+(state.cards[p.id].box===1?' · возвращённая':''):' · новая'}</small></li>)}</ul></section>}
 {!statsOnly&&<div className="picker">{q&&q.day>day?<p role="alert">Дата устройства раньше сохранённого учебного дня. Обучение возобновится после восстановления даты.</p>:<><button className="primary" disabled={busy||!remaining&&!extras&&!offers} onClick={()=>onStart('all')}>Начать обучение</button><button disabled={busy||!newAvailable} onClick={()=>onStart('new')}>Только новые карточки</button><button disabled={busy||!reviewAvailable} onClick={()=>onStart('reviews')}>Только повторения</button><button disabled={busy||!ready||(!extras&&!offers)||!!available(state,q).length} onClick={()=>onStart('extra')}>Дополнительное закрепление</button>{ready&&q.session&&nextTask(state,scope,day)&&<button disabled={busy} onClick={onResume}>Продолжить занятие</button>}</>}</div>}</section>;
}
type Action='read'|'remember'|'forget'|'yes'|'no';
export function LeitnerTraining(p:Common&{generic:boolean;busy:boolean;onAnswer:(id:string,a:Action,kind:'read'|'review'|'offer'|'extra')=>void;onHome:()=>void;onActive:()=>void;speak:(s:string,lang?:string)=>void;media?:(id:string,side:"front"|"back")=>React.ReactNode}){
 const task=nextTask(p.state,p.scope,p.day),phrase=p.phrases.find(x=>x.id===task?.id);
 if(!task||!phrase)return <section className="card"><h2>Занятие завершено</h2><p>Расписание сохранено. Незавершённые обязательные карточки остаются доступными.</p><button onClick={p.onHome}>К коробке</button>{p.phrases.some(x=>(p.state.cards[x.id]?.box||0)>=4)&&<><button onClick={p.onActive}>Перейти к активному обучению (FSRS)</button><small>Добровольно. Оценки Лейтнера не переносятся в FSRS.</small></>}</section>;
 return <LeitnerItem key={task.id+':'+task.kind} {...p} phrase={phrase} kind={task.kind}/>;
}
function LeitnerItem(p:Parameters<typeof LeitnerTraining>[0]&{phrase:Phrase;kind:'read'|'review'|'offer'|'extra'}){
 const [revealed,R]=useState(false),{phrase,kind}=p,c=p.state.cards[phrase.id],show=kind==='read'||revealed;
 const [reverse,V]=useState(()=>localStorage.getItem('leitner-direction')==='ru'),[flipped,F]=useState(false);
 const german=!(reverse!==flipped),de=phrase.de.replace('|',' '),ru=phrase.ru.replace('|',' ');
 const cacheKey='leitner-help-v1:'+JSON.stringify([p.scope,phrase.id,de,ru]);
 type Help={de?:string;ru?:string;analysis?:string};
 const [help,H]=useState<Help>(()=>{try{return JSON.parse(localStorage.getItem(cacheKey)||'{}')}catch{return {}}});
 const [translated,U]=useState(false),[analysisOpen,A]=useState(false),[pending,P]=useState(false),[error,E]=useState('');
 const explanation=phrase.exampleDe||help.de||'';
 const save=(patch:Help)=>H(old=>{const next={...old,...patch};try{localStorage.setItem(cacheKey,JSON.stringify(next))}catch{}return next});
 const request=async(type:'de'|'ru'|'analysis')=>{if(pending)return;P(true);E('');try{
 const instruction=type==='de'?'Gib genau eine kurze, einfache deutsche Bedeutung oder ein Anwendungsbeispiel. Keine Übersetzung, keine Synonyme.':type==='ru'?'Переведи только немецкое пояснение на русский.':'Объясни выражение по-русски: значение в контексте, грамматика, отделяемые приставки и отличие от исходного глагола, если применимо. Кратко, без выдуманных правил.';
 const answer=await ask([{role:'system',content:instruction},{role:'user',content:JSON.stringify({de,ru,explanation:type==='ru'?explanation:undefined})}]);save({[type]:answer.trim()});
 }catch(e){E(String(e))}finally{P(false)}};
 useEffect(()=>{if(!p.generic&&kind!=='offer'&&!explanation&&navigator.onLine&&readEngine()!=='off'&&(readEngine()==='local'||readKeys().some(k=>k.enabled&&k.apiKey)))void request('de')},[]);
 const flip=()=>{F(!flipped);R(true);U(false);A(false)};
 const direction=()=>{V(!reverse);F(false);U(false);A(false);localStorage.setItem('leitner-direction',reverse?'de':'ru')};
 const mark=(a:Action)=>p.onAnswer(phrase.id,a,kind);
 if(kind==='offer')return <section className="card"><h2>Повторить сегодня ещё один раз для закрепления?</h2><p>{phrase.de.replace('|',' ')}</p><button disabled={p.busy} onClick={()=>mark('yes')}>Да, повторить в конце занятия</button><button disabled={p.busy} onClick={()=>mark('no')}>Нет, достаточно</button></section>;
 return <section className="card"><small>{kind==='extra'?'Дополнительное закрепление':kind==='read'?(c?'Повторное знакомство':'Первичное знакомство'):'Отсек '+c?.box}</small>
 <button onClick={direction}>{reverse?'RU → DE':'DE → RU'}</button>
 <button className="card" onClick={flip} aria-label="Перевернуть карточку"><h2>{german?de:ru}</h2></button>
 {p.media?.(phrase.id,german?'front':'back')}
 {german&&!p.generic&&<><button onClick={()=>p.speak(de,phrase.language)}>Прослушать</button>{show&&<>{phrase.forms&&<p>{phrase.forms}</p>}{explanation&&<><button onClick={()=>{U(!translated);if(!translated&&!help.ru&&!phrase.exampleRu)void request('ru')}}>{explanation}</button>{translated&&<p>{phrase.exampleRu||help.ru||'Перевод загружается…'}</p>}</>}
 <button disabled={pending} onClick={()=>{A(!analysisOpen);if(!analysisOpen&&!help.analysis)void request('analysis')}}>Объяснить с ИИ</button>{analysisOpen&&help.analysis&&<p style={{whiteSpace:'pre-wrap'}}>{help.analysis}</p>}</>}</>}
 {pending&&<small>Загрузка пояснения…</small>}{error&&<p role="alert">{error}</p>}
 {show?(kind==='read'?<button className="primary" disabled={p.busy} onClick={()=>mark('read')}>{c?'Повторно ознакомился':'Прочитал и понял'}</button>:<div className="tool-row"><button disabled={p.busy} onClick={()=>mark('forget')}>Не вспомнил</button><button className="primary" disabled={p.busy} onClick={()=>mark('remember')}>Вспомнил</button></div>):<button className="primary" onClick={flip}>Показать ответ</button>}</section>;
}
