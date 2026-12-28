import {frame} from './patterns';
import {rankSkillTasks} from './skills';
import { recall, type Card } from './fsrs';
import type { StudyEvent } from '../App';
import type { Phrase } from './parser';
import { normalize } from './parser';
import { groupFor, shuffle } from './language';
import deck from '../deck.json';

export const activities = {
  transform: 'Преобразование фраз',
  mixed: 'Микс',
  speed: 'На скорость',
  listen: 'На слух',
  speak: 'Устный перевод',
  reverse: 'Немецкий → русский',
  dictation: 'Диктант',
  dialogue: 'Мини-диалоги',
  context: 'Смена ситуации',
  grammar: 'Грамматика',
  article: 'Артикли',
  verb: 'Глаголы',
  government: 'Управление глаголов',
  repair: 'Закрепление',
};
export type Activity = keyof typeof activities;
export type Task = Exclude<Activity, 'mixed'>;
export const isActivity = (x: unknown): x is Activity =>
  typeof x === 'string' && Object.hasOwn(activities, x);
export const plain = (s: string) => s.replace(/\s*\|\s*/g, ' ').trim();
type Item = Pick<Phrase, 'id' | 'de' | 'ru'>;
// Two distinct cues per anchored expression. Never apply a scene to a user replacement.
const scenes: Record<string, [string, string, string, string]> = {
  '1': [
    'Wo bleibst du denn?',
    'У входа в кино тебя ждут друзья. Скажи, что скоро будешь.',
    'Bist du noch weit weg?',
    'Коллега ждёт тебя у офиса. Скажи, что уже подходишь.',
  ],
  '2': [
    'Ich bin gerade mit der Arbeit fertig.',
    'Нужно обсудить отчёт. Спроси, есть ли минутка.',
    'Was gibt’s denn?',
    'Ты звонишь другу за советом. Узнай, есть ли у него минутка.',
  ],
  '3': [
    'Ich gehe schon mal vor.',
    'В прихожей ты ещё завязываешь шнурки. Попроси немного подождать.',
    'Soll ich jetzt auflegen?',
    'Тебе надо найти номер заказа. Попроси собеседника немного подождать.',
  ],
  '5': [
    'Heute kann ich leider nicht.',
    'Вы планируете прогулку. Спроси о планах на завтра.',
    'Am Wochenende habe ich schon etwas vor.',
    'Хочешь позвать коллегу на обед. Спроси, что он делает завтра.',
  ],
  '6': [
    'Ich weiß noch nicht, ob ich komme.',
    'Ждёшь подтверждения на ужин. Попроси дать знать.',
    'Ich muss erst meinen Chef fragen.',
    'Ждёшь ответа насчёт смены. Попроси коротко сообщить решение.',
  ],
  '7': [
    'Soll ich die Tür aufmachen?',
    'Хочешь открыть дверь сам. Попроси ключ.',
    'Du kannst heute fahren.',
    'Тебе доверили машину. Попроси передать ключ.',
  ],
  '12': [
    'Ich habe heute noch nichts vor.',
    'Ты идёшь в парк. Спроси, хочет ли друг с тобой.',
    'Wohin gehst du denn?',
    'Ты собираешься за кофе. Предложи коллеге пойти вместе.',
  ],
  '23': [
    'Der Koffer ist so schwer!',
    'На вокзале у друга тяжёлый чемодан. Предложи помочь.',
    'Ich verstehe diese Aufgabe nicht.',
    'Знакомый не справляется с заданием. Предложи помощь.',
  ],
  '26': [
    'Wie kommst du zur Arbeit?',
    'Коллега спрашивает, как ты добираешься до работы. Скажи, что на велосипеде.',
    'Nimmst du den Bus zum See?',
    'Друзья едут на озеро. Скажи, что поедешь на велосипеде.',
  ],
  '38': [
    'Ich muss das noch fertig schreiben.',
    'Зайди к занятому коллеге. Спроси, можно ли ненадолго отвлечь.',
    'Ich lese gerade.',
    'Ты хочешь обратиться к читающему человеку. Вежливо попроси минутку внимания.',
  ],
  '44': [
    'Was möchtest du bestellen?',
    'В кафе ты ещё выбираешь. Попроси дать немного подумать.',
    'Passt dir der Termin am Montag?',
    'Тебе предлагают время встречи. Попроси дать немного подумать.',
  ],
  '51': [
    'Kommst du mit ins Kino?',
    'Друзья зовут в кино. Скажи, что сегодня остаёшься дома.',
    'Fährst du heute ins Büro?',
    'Ты решил поработать из дома. Скажи, что сегодня остаёшься дома.',
  ],
  '84': [
    'Ich muss noch das Regal aufbauen.',
    'У друга новая мебель. Спроси, справится ли он один.',
    'Der Bericht muss heute fertig sein.',
    'Коллегу ждёт срочный отчёт. Узнай, справится ли он самостоятельно.',
  ],
  'chunk-1': [
    'Kommt Anna heute zur Besprechung?',
    'На работе спрашивают об Анне. Ты понятия не имеешь, придёт ли она сегодня.',
    'Ist Lea heute beim Training dabei?',
    'В спортзале ждут Леа. Ты понятия не имеешь, придёт ли она сегодня.',
  ],
  'chunk-3': [
    'Kommst du heute mit zum See?',
    'Приятели зовут на озеро. Объясни, что остаёшься дома, потому что надо работать.',
    'Gehen wir heute Abend aus?',
    'Вечером тебя пригласили в город. Объясни, что останешься дома из-за работы.',
  ],
  'chunk-4': [
    'Wann sollen wir das besprechen?',
    'Хочешь обсудить поездку. Попроси позвонить, когда будет время.',
    'Ich muss jetzt in eine Sitzung.',
    'Коллега спешит на встречу. Попроси позвонить, когда освободится.',
  ],
};
const government: Record<string, [string, string]> = {
  '16': ['an', 'denken an + Akkusativ · думать о чём-либо'],
  '18': ['nach', 'jemanden nach etwas fragen · nach требует Dativ'],
  '21': ['an', 'arbeiten an + Dativ · работать над чем-либо'],
  '24': ['über', 'mit jemandem über etwas sprechen · mit + Dativ, über + Akkusativ'],
  '41': ['auf', 'sich freuen auf + Akkusativ · с радостью ждать чего-либо'],
  '50': ['über', 'reden über + Akkusativ · говорить о чём-либо'],
  '55': ['auf', 'hoffen auf + Akkusativ · надеяться на что-либо'],
  '61': ['für', 'jemanden für … halten · считать кого-либо кем-либо или каким-либо'],
  '72': ['von', 'erzählen von + Dativ · рассказывать о чём-либо'],
  '85': ['für', 'jemandem für etwas danken · кому в Dativ, за что в Akkusativ'],
  '89': ['auf', 'es kommt auf … an + Akkusativ · это зависит от …'],
  '95': ['für', 'sich entscheiden für + Akkusativ · выбрать что-либо'],
  '100': ['an', 'sich erinnern an + Akkusativ · помнить о ком-либо'],
};
export function governmentRule(p: Item) {
  const base = original.get(p.id);
  return base && base.de === p.de ? government[p.id] : undefined;
}
const original = new Map(deck.map((x) => [x.id, x]));
export function scene(p: Item, n: number) {
  const row = scenes[p.id],
    base = original.get(p.id);
  if (!row || !base || base.de !== p.de || base.ru !== p.ru) return;
  const i = (n % 2) * 2;
  return { line: row[i], situation: row[i + 1] };
}
export function gaps(p: Item, kind: Task) {
  const tokens = plain(p.de).split(/\s+/);
  return tokens.flatMap((word, i) => {
    const group = groupFor(word);
    if (!group || !['article', 'verb', 'grammar', 'government'].includes(kind)) return [];
    if (kind === 'government') {
      if (group.type !== 'preposition' || normalize(word) !== governmentRule(p)?.[0]) return [];
    } else if (kind !== 'grammar' && kind !== group.type) return [];
    // Avoid demonstrative and standalone "das".
    if (
      group.type === 'article' &&
      !/^[A-ZÄÖÜ]/.test(tokens[i + 1] || '') &&
      !/^nächsten$/.test(tokens[i + 1] || '')
    )
      return [];
    if (
      group.type === 'preposition' &&
      (!tokens[i + 1] ||
        /[,.!?]$/.test(word) ||
        (normalize(word) === 'zu' && /en[.!?]?$/.test(tokens[i + 1])))
    )
      return [];
    if (group.type === 'verb' && ['ein', 'zu'].includes(normalize(tokens[i - 1] || ''))) return [];
    if (kind === 'grammar' && !['pronoun', 'conjunction', 'preposition', 'negation'].includes(group.type))
      return [];
    return [{ word, index: i, group, tokens }];
  });
}
export function eligible(p: Item, kind: Activity, pool: Item[]) {
  if (kind === 'transform') return !!frame(p);
  if (kind === 'context' || kind === 'dialogue') return !!scene(p, 0);
  if (['grammar', 'verb', 'article', 'government'].includes(kind)) return gaps(p, kind as Task).length > 0;
  if (kind === 'reverse' || kind === 'listen')
    return pool.some((x) => normalize(x.ru) !== normalize(p.ru) && normalize(x.de) !== normalize(p.de));
  return true;
}
export function profile(history: StudyEvent[]) {
  const recent = history.slice(-6);
  const points = recent.reduce(
    (sum, e, i) => sum + (i + 1) * (e.ok ? (e.hints ? 0.55 : e.rating === 2 ? 0.75 : 1) : 0),
    0,
  );
  const score = recent.length
    ? Math.round((100 * points) / ((recent.length * (recent.length + 1)) / 2))
    : null;
  const last = recent.at(-1),
    risk =
      last && !last.ok ? 3 : last?.hints || last?.rating === 2 ? 2 : score !== null && score < 75 ? 1 : 0;
  const independent = recent.slice(-3).filter((e) => e.ok && !e.hints && e.rating >= 3).length;
  return {
    score,
    risk,
    fluent: independent === 3,
    pairs: recent.flatMap((e) => (e.pair ? [e.pair] : [])).reverse(),
  };
}
export function histories(events: StudyEvent[]) {
  const map = new Map<string, StudyEvent[]>();
  for (const e of events) {
    if (!map.has(e.id)) map.set(e.id, []);
    map.get(e.id)!.push(e);
  }
  return map;
}
export function practiceList(
  phrases: Phrase[],
  events: StudyEvent[],
  kind: Activity,
  cards: Record<string, Card> = {},
) {
  const map = histories(events);
  return phrases
    .filter((p) => eligible(p, kind, phrases))
    .map((p) => {
      const h = map.get(p.id) || [];
      const { rank, probability } = priority(h, cards[p.id]);
      return { p, rank, probability, at: h.at(-1)?.at || 0 };
    })
    .sort((a, b) => b.rank - a.rank || (a.probability ?? 1) - (b.probability ?? 1) || a.at - b.at)
    .slice(0, 10)
    .map((x) => x.p);
}
export function chooseTask(
  p: Item,
  history: StudyEvent[],
  pool: Item[],
  index: number,
  previous?: Task,
): Task {
  const stats = profile(history),
    last = history.at(-1);
  const focus = last?.issue;
  if (focus === 'pronoun' && frame(p) && last?.activity !== 'transform') return 'transform';
  if (stats.risk >= 2 && last?.activity !== 'repair') {
    if ((focus === 'article' || focus === 'verb') && eligible(p, focus, pool)) return focus;
    if (focus === 'preposition' && eligible(p, 'government', pool)) return 'government';
    if (
      focus &&
      ['pronoun', 'preposition', 'conjunction', 'negation'].includes(focus) &&
      eligible(p, 'grammar', pool)
    )
      return 'grammar';
    return 'repair';
  }
  const cycle: Task[] = stats.fluent
    ? ['speed', 'dictation', 'speak', 'context', 'dialogue', 'reverse']
    : [
        'repair',
        'reverse',
        'listen',
        'grammar',
        'article',
        'verb',
        'dialogue',
        'context',
        'speak',
        'speed',
        'dictation',
      ];
  const first = (index + history.length) % cycle.length;
  return (
    rankSkillTasks([...cycle.slice(first), ...cycle.slice(0, first)],history).find(
      (k) => k !== previous && k !== last?.activity && eligible(p, k, pool),
    ) || 'repair'
  );
}
export function translations(p: Item, pool: Item[]) {
  const seen = new Set([normalize(p.ru)]),
    answers = [plain(p.ru)];
  for (const x of shuffle(pool)) {
    const key = normalize(x.ru);
    if (seen.has(key) || normalize(x.de) === normalize(p.de)) continue;
    answers.push(plain(x.ru));
    seen.add(key);
    if (answers.length === 4) break;
  }
  return shuffle(answers);
}

export function priority(h: StudyEvent[], card?: Card, now = new Date()) {
  const stats = profile(h),
    probability = recall(card, now);
  // Keep current errors first. A recent successful rehearsal yields to other due items.
  const last = h.at(-1),
    recent = last?.practice && last.ok && now.getTime() - last.at < 86400000;
  const low = !recent && probability !== null && probability < 0.9;
  return { ...stats, probability, rank: Math.max(stats.risk, low ? 1 : 0) };
}
export function weakItems(
  phrases: Phrase[],
  events: StudyEvent[],
  cards: Record<string, Card>,
  now = new Date(),
) {
  const map = histories(events);
  return phrases
    .map((p) => ({ p, ...priority(map.get(p.id) || [], cards[p.id], now) }))
    .filter((x) => x.rank > 0)
    .sort(
      (a, b) =>
        b.rank - a.rank || (a.probability ?? 1) - (b.probability ?? 1) || (a.score ?? 100) - (b.score ?? 100),
    );
}
