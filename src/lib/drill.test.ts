import {expect,test} from 'vitest';
import {mistakeHint,nextHint,isMode,intervalLabel} from './drill';
test('hints increase only when needed',()=>{
  expect([0,1,2,3,6].map(n=>mistakeHint(n,0))).toEqual([0,0,1,2,2]);
  expect(mistakeHint(0,2)).toBe(2);
  expect(nextHint(['sie','heute','kommt.'],'sie',1)).toBe('Следующее слово: h…');
  expect(nextHint(['sie','heute','kommt.'],'sie gestern',2)).toBe('Следующее слово: heute');
  expect(nextHint(['sie','heute','kommt.'],'sie heute kommt.',2)).toBe('');
});
test('mode validation and readable compact intervals',()=>{
  expect(isMode('tail_given')).toBe(true);expect(isMode('bad')).toBe(false);
  const now=new Date(0);
  expect(intervalLabel(new Date(0),now)).toBe('0 с');
  expect(intervalLabel(new Date(600000),now)).toBe('10 мин');
  expect(intervalLabel(new Date(90000000),now)).toBe('1 д 1 ч');
});
