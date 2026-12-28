import { expect, test } from 'vitest';
import { diagnose, feedbackFor } from './diagnostics';

test('article omission does not cascade or become word order', () => {
  expect(diagnose('Ich sehe den Hund.', 'ich sehe Hund')).toEqual([
    {kind:'missing',index:2,issue:'article'}
  ]);
});
test('independent errors with progressive case cue', () => {
  const d=diagnose('Ich helfe dir mit dem Brief', 'Ich helfe dich mit den Brief');
  expect(d.map(x=>x.pair)).toEqual(['dir→dich','dem→den']);
  expect(feedbackFor(d,0)).not.toContain('Dativ');
  expect(feedbackFor(d,1)).toContain('mit + Dativ');
});
test('context across slot boundary, ambiguous preposition excluded', () => {
  expect(diagnose('dem Bus','den Bus','Ich fahre mit')[0].cue).toBe('mit + Dativ');
  expect(diagnose('in den Bus','in dem Bus')[0].cue).toBeUndefined();
});
test('duplicate and trailing tokens', () => {
  expect(diagnose('ich bin da','ich bin bin da')[0].kind).toBe('extra');
  expect(diagnose('ich bin da','ich bin da jetzt')[0].index).toBe(3);
});
test('order with and without another error', () => {
  expect(diagnose('sie heute kommt','kommt sie heute')[0].issue).toBe('order');
  expect(diagnose('weil er den Hund sieht','weil er dem sieht Hund').map(x=>x.kind)).toEqual(['replace','order']);
});
test('normalization, empty input and bounded comparison', () => {
  expect(diagnose('Grüß dich!', 'grüß dich')).toEqual([]);
  expect(diagnose('Hallo','')[0].kind).toBe('missing');
  expect(diagnose('Hallo','x '.repeat(500))[0].kind).toBe('long');
});
