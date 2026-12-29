import {LocalMedia} from '../components/LocalMedia';
import type {CardMedia} from '../lib/importMedia';
import React, { useMemo, useState } from 'react';
import { isGerman } from '../lib/cardStudio';
import { activities, profile } from '../lib/activities';
import { labels } from '../lib/language';
import { ChunkDrill } from '../components/ChunkDrill';
import { RatingButtons, type Grade, grades } from '../components/RatingButtons';
import { Shadowing } from '../components/Shadowing';
import { splitChunk, type Chunk } from '../lib/chunks';
import { isMode, modes, type Mode, type AttemptDetails } from '../lib/drill';
import type { Phrase } from '../lib/parser';
import { Rating, type Card } from '../lib/fsrs';
import type { StudyEvent } from '../App';

function toChunk(p: Phrase): Chunk | null {
  if(!isGerman(p))return null;
  const x = p as Phrase & Partial<Chunk>;
  try {
    splitChunk(p.de);
    splitChunk(p.ru);
    return { ...p, tag: x.tag || p.verb, distractors: x.distractors || [] };
  } catch {
    return null;
  }
}
const modeKey = 'fluency-drill-mode';
export function initialMode(): Mode {
  try {
    const m = localStorage.getItem(modeKey);
    return isMode(m) ? m : 'auto';
  } catch {
    return 'auto';
  }
}
type Rate = (g: Grade, errors: number, details?: AttemptDetails) => void;
export function TrainingTab(p: {
  media?:CardMedia[];
  correction?: (d: AttemptDetails) => void;
  classicOnly?:boolean;
  fixedDirection?:boolean;
  mode: Mode;
  phrase: Phrase;
  phrases: Phrase[];
  index: number;
  total: number;
  progress?: Card;
  events: StudyEvent[];
  speak: (s: string, lang?:string) => void;
  onRate: Rate;
  onAdd?: (c: Chunk[], destination: 'now'|'end'|'library') => number;
}) {
  const card = useMemo(() => p.classicOnly||p.media?.length?null:toChunk(p.phrase), [p.phrase,p.classicOnly,p.media]),
    deck = useMemo(() => p.classicOnly?[]:p.phrases.map(toChunk).filter((x): x is Chunk => x !== null), [p.phrases,p.classicOnly]);
  const history = p.events.filter((e) => e.id === p.phrase.id);
  const stats = profile(history);
  return (
    <>
      <div className="session-meter">
        <span>
          {p.index + 1} / {p.total}
        </span>
        <progress value={p.index + 1} max={p.total} />
        <span>{stats.score === null ? 'Новая' : 'Освоение ' + stats.score + '%'}</span>
      </div>
      {card ? (
        <ChunkDrill
          key={'drill:' + card.id}
          card={card}
          stats={stats}
          correction={p.correction}
          deck={deck}
          progress={p.progress}
          speak={p.speak}
          onRate={p.onRate}
          onAdd={p.onAdd}
          mode={p.mode}
        />
      ) : (
        <LegacyDrill
          key={'drill:' + p.phrase.id}
          phrase={p.phrase}
          media={p.media}
          fixedDirection={p.fixedDirection}
          classicOnly={p.classicOnly}
          correction={p.correction}
          progress={p.progress}
          speak={p.speak}
          onRate={p.onRate}
        />
      )}
      <AnswerHistory key={'history:' + p.phrase.id} events={history} />
    </>
  );
}
function AnswerHistory({ events }: { events: StudyEvent[] }) {
  const correct = events.filter((e) => e.ok).length;
  return (
    <details className="answer-history">
      <summary>
        <span>История ответов</span>
        <span className="history-count">
          <b className="correct-count">{correct}</b> /{' '}
          <b className="error-count">{events.length - correct}</b>
        </span>
      </summary>
      {events.length === 0 ? (
        <p>Пока нет ответов.</p>
      ) : (
        <>
          <div className="marks" aria-label="Последние 30 ответов">
            {events.slice(-30).map((e, i) => (
              <i key={i} className={e.ok ? 'good' : 'bad'} />
            ))}
          </div>
          <ul>
            {events
              .slice(-20)
              .reverse()
              .map((e, i) => (
                <li key={i}>
                  <span className={e.ok ? 'correct-count' : 'error-count'}>
                    {e.ok ? '✓' : '×'}{' '}
                    {e.practice ? (e.ok ? 'Верно' : 'Повтор') : grades.find(([, g]) => g === e.rating)?.[0]}
                  </span>
                  <span>
                    {e.errors !== undefined
                      ? 'Ошибок: ' + e.errors + ' · Подсказок: ' + (e.hints || 0)
                      : 'Без деталей'}
                    {e.activity && (
                      <small>
                        {activities[e.activity]} · {((e.durationMs || 0) / 1000).toFixed(1)} с
                      </small>
                    )}
                    {e.issue && <small>{labels[e.issue]}</small>}
                    {!e.practice && e.mode && (
                      <small>{modes.find(([m]) => m === e.mode)?.[1] || 'Самопроверка'}</small>
                    )}
                  </span>
                  <time dateTime={new Date(e.at).toISOString()}>
                    {new Date(e.at).toLocaleDateString('ru-RU')}
                  </time>
                </li>
              ))}
          </ul>
        </>
      )}
    </details>
  );
}
function LegacyDrill({
  phrase,
  media,
  speak,
  onRate,
  progress,
  correction,
  fixedDirection,
  classicOnly,
}: {
  media?:CardMedia[];
  fixedDirection?:boolean;
  classicOnly?:boolean;
  correction?: (d: AttemptDetails) => void;
  phrase: Phrase;
  speak: (s: string, lang?:string) => void;
  onRate: Rate;
  progress?: Card;
}) {
  const [show, S] = useState(false),
    [shadow, SH] = useState(false),
    [reverse,Rev]=useState(false);
  return (
    <section>
      {!fixedDirection&&<div className="tool-row"><button aria-pressed={!reverse} disabled={show} onClick={()=>Rev(false)}>RU → язык</button><button aria-pressed={reverse} disabled={show} onClick={()=>Rev(true)}>Язык → RU</button></div>}
      <h2>{(reverse?phrase.de:phrase.ru).replace('|',' ')}</h2><LocalMedia items={media} side="front" reverse={reverse}/>
      {show ? (
        <>
          <p>{(reverse?phrase.ru:phrase.de).replace('|',' ')}</p>{phrase.forms&&<small>{phrase.forms}</small>}{phrase.rule&&<p>{phrase.rule}</p>}{phrase.exampleDe&&<p>{phrase.exampleDe}<br/><small>{phrase.exampleRu}</small></p>}
          <LocalMedia items={media} side="back" reverse={reverse}/>
          <div className="tool-row">
            <button onClick={() => speak(phrase.de.replace('|',' '),phrase.language)}>Прослушать</button>
            {!classicOnly&&<button onClick={() => SH((x) => !x)}>Shadowing</button>}
          </div>
          {shadow && <Shadowing text={phrase.de.replace('|',' ')} speak={s=>speak(s,phrase.language)} />}
          {correction ? (
            <div className="tool-row">
              <button onClick={() => correction({ practice: true, mode: 'legacy', errors: 1, hints: 0 })}>
                Не вспомнил
              </button>
              <button onClick={() => correction({ practice: true, mode: 'legacy', errors: 0, hints: 0 })}>
                Вспомнил
              </button>
            </div>
          ) : (
            <RatingButtons
              progress={progress}
              errors={0}
              hints={0}
              onRate={(g) => {
                const errors = g === Rating.Again ? 1 : 0;
                onRate(g, errors, { errors, hints: 0, mode: 'legacy' });
              }}
            />
          )}
        </>
      ) : (
        <button onClick={() => S(true)}>Показать ответ</button>
      )}
      <small>{classicOnly?'Задание профиля: самостоятельное воспроизведение.':'Карточка без разделителя: режим самостоятельного воспроизведения.'}</small>
    </section>
  );
}
