import React,{useMemo,useState} from 'react';
import {dictionary,lookup,type Entry} from '../lib/valency';
import './VerbBook.css';

type Voice={speak:(s:string)=>void};
export function VerbArticle({entry,speak}:Voice & {entry:Entry}){
  const [recall,setRecall]=useState(false);
  return <article className="verb-entry">
    <div className="verb-head">
      <h3 lang="de">{entry.lemma}</h3>
      <button onClick={()=>speak(entry.lemma)}>Слушать</button>
    </div>
    <dl>{[['Präsens',entry.present],['Präteritum',entry.past],['Perfekt',entry.perfect]].map(([label,form])=>
      <div key={label}><dt>{label}</dt><dd lang="de">{form}</dd></div>)}</dl>
    {entry.occurrences != null && <small>В корпусе из 640 видео и 27 подкастов · {entry.occurrences} употреблений глагола по всем значениям. Подсчёт автоматический.</small>}
    <button aria-pressed={recall} onClick={()=>setRecall(!recall)}>{recall?'Показать все модели':'Вспомнить без подсказок'}</button>
    {entry.senses.map((s,i)=>{
      const answer=<>
        <strong className="verb-model">{s.model}</strong>
        <button className="verb-example" lang="de" onClick={()=>speak(s.de)}>▷ {s.de}</button>
        {s.note && <p>{s.note}</p>}
      </>;
      return <section key={s.meaning}>
        <b>{i+1}. {s.meaning}</b>
        <p>{s.ru}</p>
        {recall?<details><summary>Сверить ответ</summary>{answer}</details>:answer}
      </section>
    })}
    <small>Формы для er/sie/es. В скобках указана необязательная часть или падеж возвратного местоимения. Приведены избранные речевые модели.</small>
    {entry.source && <a target="_blank" rel="noreferrer" href={'https://grammis.ids-mannheim.de/verbs/view/'+entry.source}>Статья IDS · E-VALBU ↗</a>}
  </article>
}
export function VerbBook({speak}:Voice){
  const [query,setQuery]=useState(''),[filter,setFilter]=useState(''),[selected,setSelected]=useState<Entry>();
  const items=useMemo(()=>lookup(query,filter),[query,filter]);
  return <details className="verb-book">
    <summary>Словарь глаголов · {dictionary.length}</summary>
    {selected?<><button onClick={()=>setSelected(undefined)}>← К результатам</button>
      <VerbArticle key={selected.lemma} entry={selected} speak={speak}/></>:
      <>
        <input type="search" aria-label="Поиск глагола" placeholder="hilft, помогать, auf + Akkusativ…" value={query} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label="Модель управления" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="">Все модели</option>
          {['Dativ','Akkusativ','sich','Infinitiv','придаточное'].map(v=><option key={v}>{v}</option>)}
        </select>
        <small aria-live="polite">Глаголов · {items.length}</small>
        <div className="verb-list">{items.map(v=><button key={v.lemma} onClick={()=>setSelected(v)}>
          <b lang="de">{v.lemma}</b> {v.senses.map(s=>s.meaning).join(' · ')}
        </button>)}</div>
        {!items.length && <button onClick={()=>{setFilter('');setQuery('')}}>Сбросить поиск</button>}
      </>}
  </details>
}
