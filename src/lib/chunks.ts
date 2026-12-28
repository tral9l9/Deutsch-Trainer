import { groupFor, shuffle, validPair } from './language';
import { normalize } from './parser';
export type DrillMode = 'head_given' | 'tail_given' | 'random_slot' | 'full_build';
export type Chunk = { id: string; tag: string; ru: string; de: string; distractors: string[]; rule: string };
export function splitChunk(text: string): [string, string] {
  const parts = text.split('|').map((s) => s.trim());
  if (parts.length !== 2 || parts.some((s) => !s)) throw new Error('Нужны две непустые части, разделённые |');
  return [parts[0], parts[1]];
}
export function modeFor(
  reps: number,
  mode: DrillMode | 'auto' = 'auto',
  random = Math.random,
): Exclude<DrillMode, 'random_slot'> {
  const m =
    mode === 'auto'
      ? reps === 0
        ? 'head_given'
        : reps === 1
          ? 'tail_given'
          : reps === 2
            ? 'random_slot'
            : 'full_build'
      : mode;
  return m === 'random_slot' ? (random() < 0.5 ? 'head_given' : 'tail_given') : m;
}
export function parseChunks(text: string): Chunk[] {
  return text
    .trim()
    .split(/\r?\n/)
    .filter((s) => s.trim())
    .map((line) => {
      const [ru, de, rule = ''] = line.split(line.includes('\t') ? '\t' : ';').map((s) => s.trim());
      splitChunk(ru);
      splitChunk(de);
      return { id: crypto.randomUUID(), tag: 'Импорт', ru, de, rule, distractors: [] };
    });
}
export function bank(
  card: Chunk,
  mode: Exclude<DrillMode, 'random_slot'>,
  pool: Chunk[],
  random = Math.random,
  pairs: string[] = [],
  count = 4,
) {
  const [head, tail] = splitChunk(card.de);
  const target = (mode === 'head_given' ? tail : mode === 'tail_given' ? head : head + ' ' + tail).split(
    /\s+/,
  );
  const seen = new Set(target.map(normalize));
  const other = pool.filter((c) => c.id !== card.id).flatMap((c) => c.de.replace('|', ' ').split(/\s+/));
  const repeated = pairs
    .filter(validPair)
    .map((p) => p.split('→'))
    .filter(([a]) => seen.has(a))
    .map(([, b]) => b);
  const similar = target.flatMap((w) => groupFor(w)?.words || []);
  const extra: string[] = [];
  function add(candidates: string[], max: number) {
    for (const w of candidates) {
      if (extra.length >= max) break;
      const k = normalize(w);
      if (!k || seen.has(k) || /\s/.test(w)) continue;
      seen.add(k);
      extra.push(w);
    }
  }
  add(repeated, 1);
  add(shuffle(card.distractors, random), count);
  add(shuffle(similar, random), count - 1);
  add(shuffle(other, random), count);
  add(shuffle(similar, random), count);
  return {
    target,
    tiles: shuffle(
      [...target, ...extra].map((word, id) => ({ word, id })),
      random,
    ),
  };
}
