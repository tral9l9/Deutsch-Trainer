import { normalize } from './parser';

export const families = {
  article: ['der die das den dem des', 'ein eine einen einem einer eines'],
  pronoun: ['ich mich mir', 'du dich dir', 'er ihn ihm', 'sie ihr ihnen', 'wir uns', 'euch ihr'],
  verb: [
    'bin bist ist sind seid',
    'habe hast hat haben habt',
    'kann kannst können könnt',
    'muss musst müssen müsst',
    'will willst wollen wollt',
    'darf darfst dürfen dürft',
    'soll sollst sollen sollt',
    'werde wirst wird werden werdet',
    'gehe gehst geht gehen',
    'komme kommst kommt kommen',
    'weiß weißt wissen wisst',
    'gebe gibst gibt geben gebt',
    'helfe hilfst hilft helfen helft',
    'sehe siehst sieht sehen seht',
    'mache machst macht machen',
    'denke denkst denkt denken',
    'spreche sprichst spricht sprechen sprecht',
    'nehme nimmst nimmt nehmen nehmt',
    'bleibe bleibst bleibt bleiben',
    'fahre fährst fährt fahren fahrt',
    'finde findest findet finden',
    'lese liest lesen lest',
    'brauche brauchst braucht brauchen',
    'verstehe verstehst versteht verstehen',
    'kenne kennst kennt kennen',
    'lerne lernst lernt lernen',
    'arbeite arbeitest arbeitet arbeiten',
    'möchte möchtest möchten möchtet',
    'mag magst mögen mögt',
    'bekomme bekommst bekommt bekommen',
    'hoffe hoffst hofft hoffen',
    'kaufe kaufst kauft kaufen',
    'wohne wohnst wohnt wohnen',
    'trinke trinkst trinkt trinken',
    'fühle fühlst fühlt fühlen',
    'laufe läufst läuft laufen lauft',
    'höre hörst hört hören',
    'fange fängst fängt fangen fangt',
    'bringe bringst bringt bringen',
    'spiele spielst spielt spielen',
    'studiere studierst studiert studieren',
    'liebe liebst liebt lieben',
    'schaffe schaffst schafft schaffen',
    'gehöre gehörst gehört gehören',
    'nenne nennst nennt nennen',
    'danke dankst dankt danken',
    'fliege fliegst fliegt fliegen',
    'plane planst plant planen',
    'entscheide entscheidest entscheidet entscheiden',
    'suche suchst sucht suchen',
    'rede redest redet reden',
    'sitze sitzt sitzen',
    'treffe triffst trifft treffen trefft',
  ],
  preposition: ['an auf für mit von zu bei nach über in aus um'],
  conjunction: ['ob dass weil wenn obwohl', 'wo wann warum wie wer was'],
  negation: ['nicht kein keine keinen keinem keiner'],
};
export const labels = {
  article: 'Артикли',
  verb: 'Формы глагола',
  pronoun: 'Местоимения',
  preposition: 'Предлоги',
  conjunction: 'Союзы и вопросы',
  negation: 'Отрицание',
  order: 'Порядок слов',
  form: 'Выбор слова',
  meaning: 'Значение фразы',
  reveal: 'Открыт ответ',
};
export type Issue = keyof typeof labels;
export const groups = Object.entries(families).flatMap(([type, rows]) =>
  rows.map((row) => ({ type: type as keyof typeof families, words: row.split(' ') })),
);
export function groupFor(w: string) {
  const key = normalize(w);
  return groups.find((g) => g.words.includes(key));
}
export function validPair(pair: unknown): pair is string {
  if (typeof pair !== 'string') return false;
  const [a, b] = pair.split('→');
  return a !== b && pair === a + '→' + b && groups.some((g) => g.words.includes(a) && g.words.includes(b));
}
export function identify(expected: string, answer: string) {
  const target = normalize(expected).split(' '),
    given = normalize(answer).split(' ');
  const i = target.findIndex((w, j) => given[j] !== w);
  const a = target[i],
    b = given[i];
  if (!a) return { issue: 'form' as Issue };
  const pair = a + '→' + b;
  if (b && target.slice(i + 1).includes(b)) return { issue: 'order' as Issue };
  if (validPair(pair)) return { issue: groupFor(a)?.type || ('form' as Issue), pair };
  return { issue: groupFor(a)?.type || ('form' as Issue) };
}
export function shuffle<T>(list: T[], rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
