import {test,expect} from 'vitest';
import deck from '../deck.json';
import {dictionary,entryFor,lookup} from './valency';

test('starter examples have a matching entry and edited cards cannot inherit it',()=>{
  for(const p of deck.slice(0,100)){
    expect(entryFor(p)?.lemma).toBe(p.verb);
    expect(entryFor({...p,de:'Anders.'})).toBeUndefined();
  }
});
test('all entries have distinct meanings, principal parts and bilingual examples',()=>{
  expect(new Set(dictionary.map(v=>v.lemma)).size).toBe(103);
  for(const v of dictionary){
    expect(v.perfect).toMatch(/^(hat|ist) /);
    expect(v.present && v.past).toBeTruthy();
    expect(new Set(v.senses.map(s=>s.meaning)).size).toBe(v.senses.length);
    for(const s of v.senses){
      expect(s.model).not.toMatch(/\b(A|D|Inf|Adj)\b/);
      expect(s.de).not.toContain('|');
      expect(s.ru).toMatch(/[а-яё]/i);
    }
  }
});
test('search forms, meaning and case in the same sense',()=>{
  const results=(q:string,f='')=>lookup(q,f).map(v=>v.lemma);
  expect(results('half','Dativ')).toContain('helfen');
  expect(results('предвкушать','Akkusativ')).toContain('freuen');
  expect(results('auf + Akkusativ')).toContain('warten');
  expect(results('представлять себе','Dativ')).toContain('vorstellen');
  expect(results('против чего-либо','Dativ')).not.toContain('helfen');
  expect(results('hat angerufen')).toContain('anrufen');
});
