import {VerbArticle} from './VerbBook';
import {entryFor} from '../lib/valency';
import { alternative, transform, frame } from '../lib/patterns';
import { diagnose, feedbackFor } from '../lib/diagnostics';
import React, { useEffect, useRef, useState } from 'react';
import {
  activities,
  governmentRule,
  chooseTask,
  gaps,
  plain,
  profile,
  scene,
  translations,
  type Activity,
} from '../lib/activities';
import type { StudyEvent } from '../App';
import { normalize, type Phrase } from '../lib/parser';
import { identify, labels, shuffle, type Issue } from '../lib/language';
import type { AttemptDetails } from '../lib/drill';
import { bank } from '../lib/chunks';
import { Shadowing } from './Shadowing';

interface Props {
  phrase: Phrase;
  pool: Phrase[];
  history: StudyEvent[];
  kind: Activity;
  previous?: StudyEvent['activity'];
  index: number;
  last: boolean;
  speak: (s: string) => void;
  onFinish: (d: AttemptDetails) => void;
}
const shortRules: Record<string, string> = {
  A: 'Глагол требует дополнения в Akkusativ.',
  D: 'Глагол требует дополнения в Dativ.',
  'D + A': 'Получатель стоит в Dativ, предмет — в Akkusativ.',
  Inf: 'Смысловой глагол употребляется в инфинитиве.',
};
function stopwatch() {
  let start = performance.now(),
    elapsed = 0,
    running = !document.hidden;
  const read = () => Math.round(elapsed + (running ? performance.now() - start : 0));
  return {
    read,
    visibility() {
      elapsed = read();
      running = !document.hidden;
      start = performance.now();
    },
  };
}
function Microphone({ onText }: { onText: (s: string) => void }) {
  const ref = useRef<any>(null);
  const [listening, setListening] = useState(false),
    [warning, setWarning] = useState('');
  useEffect(
    () => () => {
      const r = ref.current;
      ref.current = null;
      r?.abort();
    },
    [],
  );
  function listen() {
    if (ref.current) {
      ref.current.stop();
      return;
    }
    const C = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!C) {
      setWarning('Распознавание недоступно. Введи ответ или сравни его самостоятельно.');
      return;
    }
    try {
      window.speechSynthesis?.cancel();
      const r = new C();
      ref.current = r;
      r.lang = 'de-DE';
      r.maxAlternatives = 1;
      r.onresult = (e: any) => {
        if (ref.current === r) onText(e.results[0][0].transcript);
      };
      r.onerror = () => {
        if (ref.current === r) setWarning('Не удалось распознать речь. Попробуй ещё раз или введи ответ.');
      };
      r.onend = () => {
        if (ref.current === r) {
          ref.current = null;
          setListening(false);
        }
      };
      r.start();
      setListening(true);
      setWarning('');
    } catch {
      ref.current = null;
      setWarning('Микрофон недоступен. Можно ответить письменно.');
    }
  }
  return (
    <>
      <button onClick={listen}>{listening ? 'Остановить микрофон' : 'Произнести ответ'}</button>
      <small>
        Распознавание браузера может передавать звук в облако. Проверяется текст, а не произношение.
      </small>
      {warning && <p role="status">{warning}</p>}
    </>
  );
}
export function Practice({ phrase: p, pool, history, kind, previous, index, last, speak, onFinish }: Props) {
  const [task] = useState(() => (kind === 'mixed' ? chooseTask(p, history, pool, index, previous) : kind));
  const entry=entryFor(p);
  const exercise = task === 'transform' ? transform(p,history) : undefined;
  const de = exercise?.target ?? plain(p.de),
    ru = plain(p.ru),
    stats = profile(history);
  const [assembly] = useState(() => {
    if (task !== 'repair') return null;
    const make = (q: Phrase) => ({ ...q, tag: q.verb, distractors: [], de: '_ | ' + plain(q.de) });
    return bank(make(p), 'head_given', pool.map(make), Math.random, stats.pairs, 3);
  });
  const [selected, select] = useState<number[]>([]);
  const [gap] = useState(() => {
    const options = gaps(p, task);
    if (!options.length) return undefined;
    return (
      options.find((g) => stats.pairs.some((pair) => pair.startsWith(normalize(g.word) + '→'))) ||
      options[history.length % options.length]
    );
  });
  const [cue] = useState(() => scene(p, history.filter((e) => e.activity === task).length));
  const audio = task === 'listen' || task === 'dictation',
    translation = task === 'listen' || task === 'reverse';
  const [choices] = useState(() => {
    if (translation) return translations(p, pool);
    if (!gap) return [];
    const word = normalize(gap.word);
    const related = shuffle(gap.group.words.filter((w) => w !== word));
    const confused = stats.pairs.find((x) => x.startsWith(word + '→'))?.split('→')[1];
    return shuffle([...new Set([word, ...(confused ? [confused] : []), ...related])].slice(0, 4));
  });
  const expected = gap ? gap.word : translation ? ru : de;
  const [recognized,setRecognized]=useState(false);
  const [typed, setTyped] = useState(''),
    [errors, setErrors] = useState(0),
    [hints, setHints] = useState(0),
    [issue, setIssue] = useState<Issue>(),
    [pair, setPair] = useState<string>();
  const [done, setDone] = useState(false),
    [elapsed, setElapsed] = useState(0),
    [played, setPlayed] = useState(false),
    [wrong, setWrong] = useState('');
  const [clock] = useState(stopwatch),
    [tick, update] = useState(0);
  const targetMs = task === 'speed' ? Math.max(5000, de.split(' ').length * 1500) : undefined;
  useEffect(() => {
    document.addEventListener('visibilitychange', clock.visibility);
    const id = targetMs && !done ? setInterval(() => update(clock.read()), 150) : undefined;
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', clock.visibility);
      window.speechSynthesis?.cancel();
    };
  }, [clock, done, targetMs]);
  const sent = useRef(false);
  const [shadow, setShadow] = useState(false);
  function finish() {
    if (sent.current) return;
    sent.current = true;
    onFinish({ activity: task, ...(recognized ? {recognized:true} : {}), practice: true, errors, hints, issue, pair, durationMs: elapsed, targetMs });
  }
  function check(answer: string, reveal = false) {
    if (done) return;
    const accepted = ['speed','speak','context','dialogue'].includes(task) && alternative(p,answer);
    const correct = !reveal && (normalize(answer) === normalize(expected) || accepted);
    if (!correct) {
      const differences = !translation && !gap && !assembly && !reveal ? diagnose(expected, answer) : [];
      const detected = differences[0] ?? identify(expected, answer);
      if (!reveal || !issue)
        setIssue(reveal ? 'reveal' : translation ? 'meaning' : gap ? gap.group.type : detected.issue);
      if (!translation && !reveal) setPair(detected.pair);
      if (!reveal && errors + 1 === (stats.fluent ? 3 : 2)) setHints(1);
      setErrors((x) => x + 1);
      setWrong(answer);
      if (!reveal) return;
    }
    setElapsed(clock.read());
    setDone(true);
    speak(de);
  }
  const described = gap
    ? gap.tokens.map((w, i) => (gap.index === i ? '_____' + (w.match(/[,.!?]+$/)?.[0] || '') : w)).join(' ')
    : '';
  const hintLevel = Math.max(hints, errors >= (stats.fluent ? 3 : 2) ? 1 : 0);
  return (
    <div className="practice drill">
      <div className="drill-meta">
        <b>{activities[task]}</b>
        <span>Ошибок: {errors}</span>
      </div>
      {targetMs && (
        <div className="clock">
          <progress max={targetMs} value={Math.min(done ? elapsed : tick, targetMs)} />
          <b>
            {((done ? elapsed : tick) / 1000).toFixed(1)} / {targetMs / 1000} с
          </b>
        </div>
      )}
      {targetMs && !done && tick >= targetMs && <small>Время вышло. Закончи без штрафа.</small>}
      {done ? (
        <>
          <h1 lang="de" className="prompt">
            {de}
          </h1>
          <p>{exercise?.rule ?? ru}</p>
          {!exercise && alternative(p,typed) && <p>Твой вариант принят. Выше показан образец.</p>}
          {entry && <details><summary>Словарь · {entry.lemma}</summary><VerbArticle entry={entry} speak={speak}/></details>}
          <div className="result-note" role="status">
            {issue ? labels[issue] : 'Верно'} · {(elapsed / 1000).toFixed(1)} с
            {pair ? ' · ' + pair.split('→').reverse().join(' вместо ') : ''}
          </div>
          {!exercise && (governmentRule(p) || p.rule) && <p>{governmentRule(p)?.[1] || shortRules[p.rule] || p.rule}</p>}
          <button className="primary" onClick={finish}>
            {last ? 'Завершить практику' : 'Дальше →'}
          </button>
          <button onClick={() => speak(de)}>Прослушать</button>
          <details className="drill-tools" onToggle={(e) => setShadow(e.currentTarget.open)}>
            <summary>Shadowing</summary>
            {shadow && <Shadowing text={de} speak={speak} />}
          </details>
        </>
      ) : (
        <>
          {audio ? (
            <>
              <h1 className="prompt">{translation ? 'Что прозвучало?' : 'Запиши на слух'}</h1>
              <button
                className="audio-button"
                onClick={() => {
                  speak(de);
                  setPlayed(true);
                }}
              >
                {played ? 'Послушать ещё раз' : 'Слушать фразу'}
              </button>
              <small>Если нет звука, открой текст подсказкой.</small>
            </>
          ) : exercise ? (
            <>
              <small>Ступень {exercise.index+1}</small>
              <h1 className="prompt" lang="de">{exercise.base}</h1>
              <p>{exercise.prompt}</p>
            </>
          ) : task === 'reverse' ? (
            <>
              <h1 lang="de" className="prompt">
                {de}
              </h1>
              <small>Выбери перевод</small>
            </>
          ) : gap ? (
            <>
              <h1 className="prompt" lang="de">
                {described}
              </h1>
              <p>{ru}</p>
            </>
          ) : task === 'dialogue' && cue ? (
            <>
              <button className="bubble" lang="de" onClick={() => speak(cue.line)}>
                {cue.line} ▷
              </button>
              <p>Ответь по-немецки</p>
              <h1 className="prompt">{ru}</h1>
            </>
          ) : task === 'context' && cue ? (
            <>
              <h1 className="prompt">{cue.situation}</h1>
              <small>Вспомни фразу из колоды</small>
            </>
          ) : (
            <h1 className="prompt">{ru}</h1>
          )}
          {task === 'speak' && (
            <Microphone
              onText={(v) => {
                setTyped(v);
                setRecognized(true);
                setWrong('');
              }}
            />
          )}
          {assembly ? (
            <>
              <section className="answer" lang="de">
                {typed || '___'}
              </section>
              <div className="options">
                {assembly.tiles.map((tile) => (
                  <button
                    key={tile.id}
                    disabled={selected.includes(tile.id)}
                    onClick={() => {
                      const value = [typed, tile.word].filter(Boolean).join(' ');
                      speak(tile.word);
                      if (normalize(tile.word) !== normalize(assembly.target[selected.length] || '')) {
                        check(value);
                        return;
                      }
                      select((ids) => [...ids, tile.id]);
                      setTyped(value);
                      setWrong('');
                      if (selected.length + 1 === assembly.target.length) check(value);
                    }}
                  >
                    {tile.word}
                  </button>
                ))}
              </div>
            </>
          ) : choices.length > 0 ? (
            <div className={'choice-grid ' + (gap ? 'compact' : '')}>
              {choices.map((answer) => (
                <button
                  key={answer}
                  className={wrong === answer ? 'wrong' : ''}
                  disabled={wrong === answer}
                  onClick={() => check(answer)}
                >
                  {answer}
                </button>
              ))}
            </div>
          ) : (
            <>
              <textarea
                aria-label="Ответ по-немецки"
                lang="de"
                placeholder="Auf Deutsch …"
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value);
                  setRecognized(false);
                  setWrong('');
                }}
                spellCheck={false}
                autoComplete="off"
              />
              <button className="primary" disabled={!typed.trim()} onClick={() => check(typed)}>
                Проверить
              </button>
            </>
          )}
          {wrong && (
            <p role="status" className="error-count">
              {!translation && !gap && !assembly
                ? feedbackFor(diagnose(expected, wrong), hintLevel)
                : issue && labels[issue]} · Попробуй ещё раз
            </p>
          )}
          {hintLevel > 0 && (
            <p className="drill-hint">
              {exercise ? exercise.rule : assembly
                ? 'Следующее слово: ' + assembly.target[selected.length]
                : audio
                  ? de
                  : gap
                    ? gap.word.slice(0, 2) + '…'
                    : translation
                      ? 'Первая буква перевода — ' + ru[0]
                      : de
                          .split(' ')
                          .slice(0, Math.max(1, Math.floor(de.split(' ').length / 3)))
                          .join(' ') + '…'}
            </p>
          )}
          <div className="tool-row">
            <button disabled={hintLevel > 0} onClick={() => setHints(1)}>
              {audio ? 'Открыть текст' : 'Подсказка'}
            </button>
            <button onClick={() => check('', true)}>Показать ответ</button>
          </div>
        </>
      )}
    </div>
  );
}
