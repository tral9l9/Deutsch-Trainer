import React, { useState } from 'react';
import { activities, type Activity } from '../lib/activities';
const descriptions: Record<Activity | 'plan' | 'free', string> = {
  plan: 'Сначала повторения, затем новые выражения.',
  mixed: 'Задания меняются с учётом последних ответов.',
  transform: 'Измени фразу по заданию. Следующая ступень откроется после самостоятельного ответа.',
  speed: 'Введи немецкую фразу на время. За задержку штрафа нет.',
  listen: 'Прослушай немецкую реплику и выбери перевод.',
  speak: 'Скажи фразу по-немецки и проверь распознанный текст.',
  reverse: 'Прочитай немецкую фразу и выбери перевод.',
  dictation: 'Запиши немецкую фразу на слух.',
  dialogue: 'Прочитай реплику собеседника и ответь по подсказке.',
  context: 'Вспомни знакомую фразу в другой ситуации.',
  grammar: 'Вставь предлог, местоимение, союз или отрицание.',
  article: 'Выбери форму артикля в предложении.',
  government: 'Выбери предлог, который требует глагол.',
  verb: 'Подбери форму глагола по смыслу и лицу.',
  repair: 'Повтори фразы, с которыми возникали трудности.',
  free: 'Разговор с ИИ по выбранной карточке. Нужны интернет и ключ.',
};
type Selection = Activity | 'plan' | 'free';
const plural = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? 'ответ'
    : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)
      ? 'ответа'
      : 'ответов';
export function TodayTab(p: {
  classicOnly?:boolean;
  newUsed: number;
  oldUsed: number;
  limits: number[];
  total: number;
  answers: number;
  due: number;
  onStart: () => void;
  onErrors: () => void;
  onPractice: (k: Activity) => void;
  onFree: () => void;
  weak: number;
  last?: { n: number; correct: number };
}) {
  const [selected, pick] = useState<Selection>('plan');
  const kind=p.classicOnly?'plan':selected;
  const done = p.newUsed + p.oldUsed,
    percent = done + p.due ? (100 * done) / (done + p.due) : 0;
  return (
    <div className="today">
      <div className="today-title">
        <h1>Сегодня</h1>
        <span>{new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long' }).format(new Date())}</span>
      </div>
      {p.last && (
        <p role="status" className="result-note">
          Практика завершена · без ошибок {p.last.correct} из {p.last.n}
        </p>
      )}
      <section className="daily">
        <div className="daily-line">
          <div>
            <small>План FSRS</small>
            <h2>{p.due ? 'Осталось в очереди' : done ? 'План выполнен' : 'Очередь пуста'}</h2>
          </div>
          <div
            className="day-ring"
            style={{ background: 'conic-gradient(var(--accent) ' + percent + '%, var(--line) 0)' }}
          >
            <b>{p.due}</b>
          </div>
        </div>
        <div className="daily-limits">
          {['Новые', 'Повторения'].map((label, i) => (
            <div key={label}>
              <div>
                <span>{label}</span>
                <b>
                  {i ? p.oldUsed : p.newUsed} / {p.limits[i]}
                </b>
              </div>
              <progress max={Math.max(1, p.limits[i])} value={i ? p.oldUsed : p.newUsed} />
            </div>
          ))}
        </div>
      </section>
      <div className="picker">
        {!p.classicOnly&&<><label htmlFor="activity">Формат занятия</label>
        <select id="activity" value={kind} onChange={(e) => pick(e.target.value as Selection)}>
          <option value="plan">По плану FSRS</option>
          <optgroup label="Практика без изменения FSRS">
            {Object.entries(activities).map(([v, name]) => (
              <option key={v} value={v}>
                {name}
              </option>
            ))}
          </optgroup>
          <option value="free">Свободный разговор с ИИ</option>
        </select>
        <div className="shortcuts">
          {(['mixed', 'listen', 'article'] as const).map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => pick(kind === k ? 'plan' : k)}>
              {activities[k]}
            </button>
          ))}
        </div>
        </>}
        <p>{p.classicOnly?'Вопрос–ответ. Языковые упражнения доступны в основном или языковом профиле.':descriptions[kind]}</p>
        <button
          className="primary start"
          aria-label={
            kind === 'plan' ? 'Начать тренировку ↗' : kind === 'free' ? 'К диалогу ↗' : 'Начать практику ↗'
          }
          onClick={() => (kind === 'plan' ? p.onStart() : kind === 'free' ? p.onFree() : p.onPractice(kind))}
        >
          {kind === 'plan' ? 'Начать тренировку' : kind === 'free' ? 'К диалогу' : 'Начать практику'}
          <span aria-hidden="true" className="start-arrow" />
        </button>
        {kind !== 'plan' && kind !== 'free' && <small>До 10 фраз · без изменения расписания FSRS</small>}
      </div>
      <button className="errors-link" onClick={p.onErrors}>
        Работа над ошибками<span aria-hidden="true">{p.weak} ›</span>
      </button>
      <p className="summary-line">
        {p.total} выражений · {p.answers} {plural(p.answers)}
      </p>
    </div>
  );
}
