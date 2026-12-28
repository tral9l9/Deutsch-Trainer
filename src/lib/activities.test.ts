import { fresh, review, Rating, recall } from './fsrs';
import { test, expect } from 'vitest';
import deck from '../deck.json';
import {
  priority,
  profile,
  chooseTask,
  practiceList,
  gaps,
  scene,
  translations,
  eligible,
  activities,
  plain,
} from './activities';
import { normalize } from './parser';
import { identify, validPair } from './language';
import { bank } from './chunks';
import { serializeBackup, validateBackup } from './backup';
const pool = deck.map((x) => ({ ...x, verb: x.verb || x.tag, forms: '' }));
const e = { id: '1', at: 10, ok: true, rating: 3 };
test('profiles use recent independent recall and prioritize failed items', () => {
  expect(profile([]).score).toBeNull();
  expect(profile([e, e, e]).fluent).toBe(true);
  expect(profile([e, { ...e, hints: 1 }]).score).toBeLessThan(100);
  expect(practiceList(pool, [{ ...e, id: '7', ok: false }], 'speed')[0].id).toBe('7');
  expect(chooseTask(pool[6], [{ ...e, id: '7', ok: false, issue: 'article' }], pool, 1)).toBe('article');
  expect(profile([{ ...e, ok: false }, ...Array(6).fill(e)]).score).toBe(100);
});
test('lexical confusions are separated from word order and reinforced', () => {
  expect(identify('mir', 'mich')).toMatchObject({ issue: 'pronoun', pair: 'mir→mich' });
  expect(identify('sie heute kommt', 'sie kommt heute').issue).toBe('order');
  expect(identify('den', 'dem').issue).toBe('article');
  expect(validPair('api→secret')).toBe(false);
  const b = bank(pool[0], 'tail_given', pool, () => 0.5, ['bin→bist']);
  expect(b.tiles.some((t) => t.word === 'bist')).toBe(true);
});
test('coverage and distinct choices for every source phrase', () => {
  const counts = Object.fromEntries(
    Object.keys(activities).map((k) => [k, pool.filter((p) => eligible(p, k as any, pool)).length]),
  );
  console.log(counts);
  expect(counts.government).toBe(13);
  expect(counts.dialogue).toBe(16);
  expect(counts.article).toBeGreaterThan(15);
  expect(counts.verb).toBeGreaterThan(45);
  for (const p of pool) {
    const options = translations(p, pool);
    expect(new Set(options.map(normalize)).size).toBe(4);
    expect(options).toContain(plain(p.ru));
    if (scene(p, 0)) expect(scene(p, 1)?.line).not.toBe(scene(p, 0)?.line);
    for (const kind of ['article', 'verb', 'grammar'] as const)
      for (const gap of gaps(p, kind)) expect(gap.group.words).toContain(normalize(gap.word));
  }
  expect(scene({ ...pool[0], de: 'Fremd' }, 0)).toBeUndefined();
});
test('practice backups preserve only typed fields and approved confusion pairs', () => {
  const record = {
    ...e,
    practice: true,
    activity: 'speed',
    targetMs: 6000,
    durationMs: 4567,
    issue: 'verb',
    pair: 'bin→bist',
  };
  const str = serializeBackup({
    phrases: pool,
    events: [record, { ...e, pair: 'foo→SECRET', issue: 'SECRET', activity: 'SECRET', apiKey: 'SECRET' }],
    cards: {},
    limits: [10, 100],
  });
  expect(str).not.toContain('SECRET');
  expect(validateBackup(JSON.parse(str)).events[0]).toEqual(record);
});

test('forecast is read only and only applies after a review', () => {
  const then = new Date('2025-01-01T10:00:00Z'),
    now = new Date('2025-04-01T10:00:00Z');
  expect(recall(fresh(), now)).toBeNull();
  const card = review(fresh(), Rating.Good, then),
    saved = JSON.stringify(card);
  expect(priority([e], card, now).rank).toBe(1);
  expect(priority([{ ...e, practice: true, at: +now }], card, now).rank).toBe(0);
  expect(JSON.stringify(card)).toBe(saved);
});

test('mixed practice varies adjacent tasks when there is no priority error', () => {
  let last: ReturnType<typeof chooseTask> | undefined;
  for (const [index, p] of pool.slice(0, 10).entries()) {
    const next = chooseTask(p, [], pool, index, last);
    expect(next).not.toBe(last);
    last = next;
  }
});
