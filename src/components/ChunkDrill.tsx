import {VerbArticle} from './VerbBook';
import {entryFor} from '../lib/valency';
import { alternative } from '../lib/patterns';
import { diagnose, feedbackFor } from '../lib/diagnostics';
import { generateCross, explain } from '../lib/aiGeneration';
import React, { useState, useRef, useEffect } from 'react';
import { bank, splitChunk, modeFor, type Chunk } from '../lib/chunks';
import { identify, type Issue } from '../lib/language';
import type { profile } from '../lib/activities';
import { normalize } from '../lib/parser';
import type { Card } from '../lib/fsrs';
import { mistakeHint, nextHint, type Mode, type AttemptDetails } from '../lib/drill';
import { RatingButtons, type Grade } from './RatingButtons';
import { Shadowing } from './Shadowing';

export function ChunkDrill({
  card,
  deck,
  progress,
  onRate,
  speak,
  onAdd,
  mode,
  stats,
  correction,
}: {
  correction?: (d: AttemptDetails) => void;
  stats: ReturnType<typeof profile>;
  card: Chunk;
  deck: Chunk[];
  progress?: Card;
  onRate: (grade: Grade, errors: number, details?: AttemptDetails) => void;
  speak: (text: string) => void;
  onAdd?: (cards: Chunk[], destination: 'now'|'end'|'library') => number;
  mode: Mode;
}) {
  function exercise(m: Mode) {
    const actual = modeFor(m === 'auto' && stats.risk >= 2 ? 0 : progress?.reps || 0, m);
    return {
      actual,
      b: bank(card, actual, deck, Math.random, stats.pairs, stats.risk >= 2 ? 3 : stats.fluent ? 5 : 4),
    };
  }
  const [{ actual, b }, setExercise] = useState(() => exercise(mode));
  const [picked, P] = useState<number[]>([]),
    [errors, E] = useState(0),
    [checked, C] = useState(false),
    [manual, U] = useState(false),
    [typed, T] = useState(''),
    [rule, R] = useState(false);
  const [requested, H] = useState(0),
    [hints, HC] = useState(0),
    [feedback, F] = useState(''),
    [shadow, SH] = useState(false),
    [aiBusy, AB] = useState(false),
    [aiText, AT] = useState(''),
    [lastWrong, LW] = useState('');
  const [generated, setGenerated] = useState<Chunk[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [sheet, setSheet] = useState(false);
  const [issue, setIssue] = useState<Issue>(),
    [pair, setPair] = useState<string>();
  const started = useRef(performance.now()),
    elapsed = useRef(0);
  function closeAttempt() {
    elapsed.current = Math.round(performance.now() - started.current);
    C(true);
    speak(full);
  }
  function support(n: number, manualLevel: number) {
    return mistakeHint(stats.fluent ? Math.max(0, n - 1) : n, manualLevel);
  }
  const active = useRef(true),
    rated = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const entry=checked ? entryFor(card) : undefined;
  const [head, tail] = splitChunk(card.de),
    full = head + ' ' + tail;
  const assembled = picked.map((i) => b.tiles.find((t) => t.id === i)!.word).join(' ');
  const answer = manual ? typed : assembled,
    level = support(errors, requested);
  const hint = nextHint(b.target, answer, level);
  const previousMode = useRef(mode);
  useEffect(()=>{
    if(previousMode.current===mode)return;
    previousMode.current=mode;
    if(checked)return;
    setExercise(exercise(mode)); P([]); T(''); F(''); H(0);
  },[mode]);
  function miss(value: string, showHint = true) {
    const target = b.target.join(' ');
    const differences = manual && showHint ? diagnose(target, value, actual === 'head_given' ? head : '') : [];
    const failure = differences[0] ?? identify(target, value);
    if (showHint || !issue) setIssue(showHint ? failure.issue : 'reveal');
    if (showHint) setPair(failure.pair);
    if (showHint && support(errors + 1, requested) > level) HC((x) => x + 1);
    E((x) => x + 1);
    LW(actual === 'head_given' ? head + ' ' + value : actual === 'tail_given' ? value + ' ' + tail : value);
    F(feedbackFor(differences, support(errors + 1, requested)) || 'Не совсем. Попробуй ещё раз.');
  }
  function verify() {
    if (normalize(answer) !== normalize(b.target.join(' ')) && !(manual && actual === 'full_build' && alternative(card,answer))) {
      miss(answer);
      return;
    }
    F(manual && actual === 'full_build' && alternative(card,answer) ? 'Твой вариант принят. Показан образец.' : '');
    closeAttempt();
  }
  function reveal() {
    miss(answer, false);
    F('Ответ открыт');
    closeAttempt();
  }
  function rate(g: Grade) {
    if (rated.current) return;
    rated.current = true;
    if (correction) {
      correction({ errors, hints, mode, issue, pair, durationMs: elapsed.current, practice: true });
      return;
    }
    onRate(g, errors, { errors, hints, mode, issue, pair, durationMs: elapsed.current });
  }
  async function ai(kind: 'generate' | 'explain') {
    AB(true);
    AT('');
    try {
      if (kind === 'generate') {
        const cards = await generateCross(card, deck, (s) => {
          if (active.current) AT(s);
        });
        if (active.current) {
          const seen = new Set([...deck, card].map(c => normalize(c.de.replace('|', ' '))));
          const unique = cards.filter(c => {
            const key = normalize(c.de.replace('|', ' '));
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
          });
          setGenerated(unique);
          setSelected(unique.map(c => c.id));
          setSheet(unique.length > 0);
          AT(unique.length ? '' : 'Новых выражений нет: все варианты уже есть в базе.');
        }
      } else {
        const text = await explain(card, lastWrong, (s) => {
          if (active.current) AT(s);
        });
        if (active.current) AT(text);
      }
    } catch (e) {
      if (active.current) AT(String(e));
    } finally {
      if (active.current) AB(false);
    }
  }
  return (
    <div className="drill">
      <h1 className="prompt">{splitChunk(card.ru).join(' ')}</h1>
      <div className="drill-meta">
        <span>
          {actual === 'head_given'
            ? 'Собери хвост'
            : actual === 'tail_given'
              ? 'Собери начало'
              : 'Собери всю фразу'}
        </span>
        <span className={errors ? 'error-count' : ''}>Ошибок: {errors}</span>
      </div>
      <section className="answer" aria-label="Ответ">
        {checked ? (
          full
        ) : (
          <>
            {actual === 'head_given' && <strong className="fixed-chunk">{head} </strong>}
            {manual ? (
              <textarea
                aria-label="Введи немецкую фразу"
                value={typed}
                onChange={(e) => { T(e.target.value); F(''); }}
                autoCapitalize="none"
                spellCheck={false}
              />
            ) : (
              <span>{assembled || '___'}</span>
            )}
            {actual === 'tail_given' && <strong className="fixed-chunk"> {tail}</strong>}
          </>
        )}
      </section>
      {!checked ? (
        <>
          <div className="options">
            {!manual &&
              b.tiles.map((t) => (
                <button
                  key={t.id}
                  disabled={picked.includes(t.id)}
                  onClick={() => {
                    speak(t.word);
                    if (normalize(t.word) === normalize(b.target[picked.length] || '')) {
                      P((x) => [...x, t.id]);
                      F('');
                    } else miss([assembled, t.word].filter(Boolean).join(' '));
                  }}
                >
                  {t.word}
                </button>
              ))}
          </div>
          {hint && (
            <p className="drill-hint" role="status">
              {hint}
            </p>
          )}
          <div className="tool-row">
            <button
              onClick={() => {
                U((x) => !x);
                F('');
              }}
            >
              {manual ? 'Плашки' : 'Клавиатура'}
            </button>
            <button disabled={manual || !picked.length} onClick={() => P((x) => x.slice(0, -1))}>
              Назад
            </button>
            <button
              disabled={level >= 2}
              onClick={() => {
                H(level + 1);
                HC((x) => x + 1);
              }}
            >
              Подсказка
            </button>
          </div>
          <div className="tool-row">
            <button
              className="primary"
              onClick={verify}
              disabled={manual ? !typed.trim() : picked.length !== b.target.length}
            >
              Проверить
            </button>
            <button onClick={reveal}>Показать ответ</button>
          </div>
        </>
      ) : (
        <>
          {correction ? (
            <button disabled={aiBusy} className="primary" onClick={() => rate(3)}>
              Дальше · без изменения FSRS
            </button>
          ) : (
            <>
              <p className="drill-feedback">
                {errors
                  ? 'Ответ разобран. Оцени, насколько легко было вспомнить.'
                  : 'Верно! Оцени, насколько легко было вспомнить.'}
              </p>
              <RatingButtons
                progress={progress}
                errors={errors}
                hints={hints}
                onRate={rate}
                disabled={aiBusy}
              />
            </>
          )}
        </>
      )}
      {entry && <details><summary>Словарь · {entry.lemma}</summary><VerbArticle entry={entry} speak={speak}/></details>}
      {feedback && (
        <p className="drill-feedback" role="status">
          {feedback}
        </p>
      )}
      <details
        className="drill-tools"
        onToggle={(e) => {
          if (!e.currentTarget.open) SH(false);
        }}
      >
        <summary>Инструменты</summary>
        <div className="tool-row">
          <button onClick={() => R(true)}>? Правило</button>
          {checked && <button onClick={() => speak(full)}>Прослушать</button>}
          {checked && (
            <button aria-expanded={shadow} onClick={() => SH((x) => !x)}>
              Shadowing
            </button>
          )}
        </div>
        {onAdd&&<button disabled={aiBusy} onClick={() => generated.length ? setSheet(true) : ai('generate')}>
          {generated.length ? 'Показать полученные примеры' : 'Сгенерировать ещё 6 примеров (ИИ)'}
        </button>}
        {errors > 0 && (
          <button disabled={aiBusy} onClick={() => ai('explain')}>
            Объяснить ошибку
          </button>
        )}
        {shadow && <Shadowing text={full} speak={speak} />}
      </details>
      {onAdd&&sheet && (
        <dialog aria-label="Новые примеры ИИ" ref={el => { if(el && !el.open) el.showModal(); }}
          onCancel={() => setSheet(false)} onClose={() => setSheet(false)}
          style={{position:'fixed', inset:'auto 0 0', margin:'0 auto', width:'min(100%, 640px)', maxWidth:'100%', maxHeight:'85dvh', overflow:'auto', boxSizing:'border-box', borderRadius:'20px 20px 0 0', padding:'16px', background:'Canvas', color:'CanvasText'}}>
          <h2>Новые примеры ИИ · {generated.length}</h2>
          <button type="button" aria-pressed={selected.length===generated.length} onClick={()=>setSelected(selected.length===generated.length?[]:generated.map(c=>c.id))}>{selected.length===generated.length?'Снять выделение':'Выбрать все'} · {selected.length}/{generated.length}</button>
          {generated.map(c => {
            const chosen=selected.includes(c.id);
            return <div key={c.id} style={{padding:'6px 0',display:'flex',alignItems:'stretch',gap:8}}>
              <button type="button" aria-pressed={chosen} onClick={()=>setSelected(v=>v.includes(c.id)?v.filter(id=>id!==c.id):[...v,c.id])}
                style={{flex:1,minWidth:0,textAlign:'left',padding:'16px',borderRadius:14,border:chosen?'2px solid #a3d65c':'2px solid transparent',boxShadow:chosen?'0 0 14px #a3d65655':'none',background:chosen?'#a3d65622':undefined}}>
                <strong style={{display:'block',fontSize:'1.25em',lineHeight:1.35}}>{c.de.replace('|',' ')}</strong>
                <span style={{display:'block',fontSize:'1.1em',marginTop:6}}>{c.ru.replace('|',' ')}</span>
              </button>
              <button type="button" aria-label={'Прослушать: '+c.de.replace('|',' ')} title="Прослушать" style={{flex:'0 0 48px',width:48,minWidth:48,padding:8,display:'grid',placeItems:'center'}} onClick={()=>speak(c.de.replace('|',' '))}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 010 6M19 6a8 8 0 010 12"/></svg></button>
            </div>;
          })}
          <div className="tool-row">
            <button onClick={()=>setSheet(false)}>Отмена</button>
            {([['now','Тренировать сейчас'],['end','Добавить в конец очереди'],['library','Сохранить в библиотеку']] as const).map(([destination,label])=><button key={destination} className={destination==='now'?'primary':undefined} disabled={!selected.length} onClick={()=>{
              const chosen=generated.filter(c=>selected.includes(c.id));
              const count=onAdd(chosen,destination);
              setGenerated(v=>v.filter(c=>!selected.includes(c.id)));
              setSelected([]);
              setSheet(false);
              AT('Добавлено карточек: '+count);
            }}>{label} ({selected.length})</button>)}
          </div>
        </dialog>
      )}
      {rule && (
        <dialog
          className="dialog-rule"
          ref={(element) => {
            if (element && !element.open) element.showModal();
          }}
          onClose={() => R(false)}
          aria-label="Грамматическое правило"
        >
          <p>{card.rule || 'Обрати внимание на порядок слов и управление глагола.'}</p>
          <button onClick={() => R(false)}>Закрыть</button>
        </dialog>
      )}
      {(aiBusy || aiText) && (
        <p role="status">
          {aiBusy ? 'ИИ работает… ' : ''}
          {aiText}
        </p>
      )}
    </div>
  );
}
