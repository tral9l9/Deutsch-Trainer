import { slotCue } from './patterns';
import { groupFor, identify, labels, type Issue } from './language';
import { normalize } from './parser';

type Difference = {
  kind: 'missing' | 'extra' | 'order' | 'replace' | 'long';
  index: number;
  issue: Issue;
  pair?: string;
  cue?: string;
};

// Only unambiguous local patterns. No gender inference from an article alone.
function caseCue(previous: string, word: string) {
  if (['mit','bei','von','nach','aus','zu'].includes(previous)) return previous + ' + Dativ';
  if (['für','ohne','durch','gegen','um'].includes(previous)) return previous + ' + Akkusativ';
  if (['mir','dir','ihm','ihnen'].includes(word) && ['helfe','hilfst','hilft','helfen','helft'].includes(previous))
    return 'jemandem helfen · Dativ';
  if (['mich','dich','ihn'].includes(word) && ['sehe','siehst','sieht','sehen','seht'].includes(previous))
    return 'jemanden sehen · Akkusativ';
}

export function diagnose(expected: string, answer: string, prefix = ''): Difference[] {
  const tokens = (s: string) => normalize(s).split(' ').filter(Boolean);
  const a = tokens(expected), b = tokens(answer);
  const n = a.length, m = b.length;
  if (a.join(' ') === b.join(' ')) return [];
  if (Math.max(n,m) > 160) return [{ kind:'long', index:0, issue:'form' }];
  const first = a.findIndex((w,i) => w !== b[i]);
  if (n === m && [...a].sort().join(' ') === [...b].sort().join(' '))
    return [{ kind:'order', index:first, issue:'order',
      cue: ['weil','ob','dass','obwohl','wenn'].some(w=>a.includes(w))
        ? 'Проверь позицию глагола в придаточном' : 'Сверь порядок с образцом' }];

  // Minimum edits on suffixes, including adjacent transposition.
  const d = Array.from({length:n+1}, () => new Uint16Array(m+1));
  const swap = (i:number,j:number) => i+1<n && j+1<m && a[i]===b[j+1] && a[i+1]===b[j];
  for (let i=n;i>=0;i--) {
    for (let j=m;j>=0;j--) {
      d[i][j] = i===n ? m-j : j===m ? n-i : a[i]===b[j] ? d[i+1][j+1]
        : 1 + Math.min(d[i+1][j], d[i][j+1], d[i+1][j+1], swap(i,j) ? d[i+2][j+2] : Infinity);
    }
  }
  const out: Difference[] = [];
  let i=0, j=0;
  while (i<n || j<m) {
    if (a[i]===b[j]) { i++; j++; continue; }
    const cost=d[i][j]-1;
    if (swap(i,j) && cost===d[i+2][j+2]) {
      out.push({kind:'order',index:i,issue:'order'});
      i+=2; j+=2; continue;
    }
    const type=groupFor(a[i] || '')?.type;
    const cue=type==='article'||type==='pronoun' ? caseCue(i ? a[i-1] : tokens(prefix).at(-1) || '',a[i]) ?? slotCue(expected,i) : undefined;
    if (i<n && j<m && cost===d[i+1][j+1]) {
      out.push({kind:'replace',index:i,...identify(a[i],b[j]),cue});
      i++; j++;
    } else if (i<n && cost===d[i+1][j]) {
      out.push({kind:'missing',index:i,issue:type || 'form',cue});
      i++;
    } else {
      out.push({kind:'extra',index:j,issue:'form'});
      j++;
    }
  }
  return out;
}

export function feedbackFor(items: Difference[], level: number) {
  return items.slice(0,3).map(({kind,index,issue,cue}) => {
    if (kind==='long') return 'Сверь длину ответа с образцом';
    const title = kind==='extra' ? 'Лишнее слово в ответе' : kind==='missing' ? 'Пропущено слово' : labels[issue];
    const detail = kind==='missing' && issue!=='form' ? ' · '+labels[issue] : '';
    return title+' №'+(index+1)+detail+(level && cue ? ' · '+cue : '');
  }).join(' / ');
}
