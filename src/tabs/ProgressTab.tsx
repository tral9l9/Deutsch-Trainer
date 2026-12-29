import { automaticity } from '../lib/patterns';
import {skillLabels,skillProfile,type Skill} from '../lib/skills';
import React from 'react';
import type { StudyEvent } from '../App';
import type { Phrase } from '../lib/parser';
import { constructionStats } from '../lib/analytics';
import type { Card } from '../lib/fsrs';
import { weakItems, plain } from '../lib/activities';
import { labels } from '../lib/language';
export function ProgressTab({
  events,
  learned,
  total,
  phrases,
  onPractice,
  cards,
  generic=false,
}: {
  generic?:boolean;
  cards: Record<string, Card>;
  events: StudyEvent[];
  learned: number;
  total: number;
  phrases: Phrase[];
  onPractice: (p: Phrase[]) => void;
}) {
  const accuracy = events.length ? Math.round((100 * events.filter((e) => e.ok).length) / events.length) : 0;
  const stats = constructionStats(phrases, events);

  const weak = weakItems(phrases, events, cards);
  const issues = new Map<string, number>(),
    pairs = new Map<string, number>();
  const timing = automaticity(events);
  const speeds = events.filter((e) => e.targetMs && e.durationMs != null);
  for (const e of events) {
    if (e.issue) issues.set(labels[e.issue], 1 + (issues.get(labels[e.issue]) || 0));
    if (e.pair) pairs.set(e.pair, 1 + (pairs.get(e.pair) || 0));
  }
  return (
    <>
      <h1 className="progress-title">Прогресс</h1>
      <section className="progress-data">
        <div className="daily-line">
          <strong>Точность</strong>
          <b>{accuracy}%</b>
        </div>
        <progress aria-label="Точность" value={accuracy} max={100} />
        <p>Ответов за всё время · {events.length}</p>
        <div className="daily-line">
          <strong>Карточки FSRS</strong>
          <b>
            {learned} / {total}
          </b>
        </div>
        <progress aria-label="Охват базы" value={learned} max={Math.max(1, total)} />
        {speeds.length > 0 && (
          <p>
            В срок и без ошибок ·{' '}
            {speeds.filter((e) => e.ok && (e.durationMs ?? Infinity) <= (e.targetMs ?? 0)).length} из{' '}
            {speeds.length}
          </p>
        )}
      </section>
      {!generic&&<><section>
        <h2>Автоматизм письма</h2>
        <p>{timing.independent} из {timing.total} · верно с первой попытки без подсказок в отведённое время</p>
        <small>Последние 20 заданий «На скорость». Скорость речи не измеряется.</small>
      </section>
      <section><h2>Навыки по типам заданий</h2>{Object.entries(skillProfile(events)).map(([k,v])=><div key={k} className="construction-stat"><strong>{skillLabels[k as Skill]}</strong><p>{v.attempts? v.correct+' / '+v.attempts+' без ошибок':'Нет наблюдений'}</p>{v.knownHints>0&&<small>Без ошибок и подсказок: {v.independent} / {v.knownHints}</small>}{v.attempts>0&&v.attempts<5&&<small> · мало данных</small>}</div>)}<small>Результаты конкретных заданий, не оценка CEFR. Для устных ответов проверяется распознанный текст. Произношение не оценивается.</small></section></>}
      <section>
        <h2>Что закрепить</h2>
        {weak.length ? (
          <>
            {weak.slice(0, 5).map((x) => (
              <p className="daily-line" key={x.p.id}>
                <span>{plain(x.p.de)}</span>
                <b>
                  {x.score === null ? '—' : x.score + '%'}
                  {x.probability !== null && <small>FSRS {Math.round(x.probability * 100)}%</small>}
                </b>
              </p>
            ))}
            <button onClick={() => onPractice(weak.slice(0, 10).map((x) => x.p))}>
              Закрепить фразы ({Math.min(10, weak.length)})
            </button>
          </>
        ) : (
          <p>Пока нет фраз для закрепления.</p>
        )}
        <small>
          Освоение опирается на последние 6 ответов. У свежих ответов больше вес. Подсказки и оценка «Трудно»
          снижают балл. FSRS отдельно оценивает вероятность вспомнить фразу. При прогнозе ниже 90% предлагаем
          закрепление.
        </small>
      </section>
      {issues.size > 0 && (
        <section>
          <h2>Где возникают ошибки</h2>
          {[...issues]
            .sort((a, b) => b[1] - a[1])
            .map(([label, n]) => (
              <p className="daily-line" key={label}>
                <span>{label}</span>
                <b>{n}</b>
              </p>
            ))}
          <small>Одна категория на попытку. Программа сравнивает ответ с образцом.</small>
          {[...pairs]
            .filter(([, n]) => n > 1)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([pair, n]) => (
              <p key={pair}>
                {pair.split('→').reverse().join(' вместо ')} · ×{n}
              </p>
            ))}
        </section>
      )}
      <section>
        <h2>По темам</h2>
        {!stats.length && <p>Здесь появится статистика после первых ответов.</p>}
        {stats.map((g) => (
          <div className="construction-stat" key={g.label}>
            <strong>
              {g.label} · {g.accuracy}%
            </strong>
            <progress aria-label={g.label} value={g.accuracy} max={100} />
            <small>
              Ответов {g.attempts} · карточек {g.ids.size}
              {g.attempts < 5 ? ' · мало данных' : ''}
            </small>
            {g.practice.length > 0 && (
              <button onClick={() => onPractice(g.practice)}>Повторить ошибки ({g.practice.length})</button>
            )}
          </div>
        ))}
      </section>
    </>
  );
}
