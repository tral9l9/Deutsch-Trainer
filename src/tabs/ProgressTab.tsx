import React from 'react';
import type {StudyEvent} from '../App';
export function ProgressTab({events,learned,total}:{events:StudyEvent[];learned:number;total:number}){const accuracy=events.length?Math.round(100*events.filter(e=>e.ok).length/events.length):0;return <section><h2>Прогресс</h2><p>Ответов: {events.length}</p><p>Точность: {accuracy}%</p><progress aria-label="Точность" value={accuracy} max={100}/><p>Карточек с историей: {learned} из {total}</p><progress aria-label="Охват базы" value={learned} max={Math.max(1,total)}/></section>}
