import React from 'react';
import type {StudyEvent} from '../App';
import type {Phrase} from '../lib/parser';
import {constructionStats} from '../lib/analytics';
export function ProgressTab({events,learned,total,phrases,onPractice}:{events:StudyEvent[];learned:number;total:number;phrases:Phrase[];onPractice:(p:Phrase[])=>void}){
 const accuracy=events.length?Math.round(100*events.filter(e=>e.ok).length/events.length):0;
 const stats=constructionStats(phrases,events);
 return <><section><h2>Прогресс</h2><p>Ответов: {events.length}</p><p>Точность: {accuracy}%</p><progress aria-label="Точность" value={accuracy} max={100}/><p>Карточек с историей: {learned} из {total}</p><progress aria-label="Охват базы" value={learned} max={Math.max(1,total)}/></section><section><h2>Слабые конструкции</h2><small>По тегам и глаголам карточек, от меньшей точности к большей. Не оценка уровня CEFR.</small>{!stats.length&&<p>Появятся после первых ответов.</p>}{stats.map(g=><div className="construction-stat" key={g.label}><strong>{g.label} · {g.accuracy}%</strong><progress aria-label={g.label} value={g.accuracy} max={100}/><small>{g.attempts} ответов · {g.ids.size} карточек{g.attempts<5?' · мало данных':''}</small>{g.practice.length>0&&<button onClick={()=>onPractice(g.practice)}>Повторить ошибки ({g.practice.length})</button>}</div>)}</section></>
}
