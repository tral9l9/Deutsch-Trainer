import type { Task } from './activities';
import type { Issue } from './language';
import type { DrillMode } from './chunks';
import { normalize } from './parser';
export type Mode = DrillMode | 'auto';
export const modes: ReadonlyArray<readonly [Mode, string]> = [
  ['auto', 'Авто (FSRS)'],
  ['head_given', 'Дано начало'],
  ['tail_given', 'Дан хвост'],
  ['random_slot', 'Случайно'],
  ['full_build', 'Полностью'],
];
export const isMode = (value: unknown): value is Mode => modes.some(([mode]) => mode === value);
export function mistakeHint(errors: number, requested: number) {
  return Math.min(2, Math.max(requested, errors >= 3 ? 2 : errors >= 2 ? 1 : 0));
}
export function nextHint(target: string[], answer: string, level: number) {
  const entered = normalize(answer).split(' ').filter(Boolean);
  const position = target.findIndex((word, i) => normalize(word) !== entered[i]);
  if (position < 0 || level === 0) return '';
  const word = target[position];
  return level === 1 ? 'Следующее слово: ' + word[0] + '…' : 'Следующее слово: ' + word;
}
export function intervalLabel(due: Date, now: Date) {
  const seconds = Math.max(0, Math.round((+due - +now) / 1000));
  const minutes = Math.floor(seconds / 60),
    hours = Math.floor(minutes / 60),
    days = Math.floor(hours / 24);
  return days
    ? days + ' д' + (hours % 24 ? ' ' + (hours % 24) + ' ч' : '')
    : hours
      ? hours + ' ч' + (minutes % 60 ? ' ' + (minutes % 60) + ' м' : '')
      : minutes
        ? minutes + ' мин'
        : seconds + ' с';
}
export type AttemptDetails = LearningDetails & { errors: number; hints: number; mode?: Mode | 'legacy' };

export type LearningDetails = {
  activity?: Task;
  recognized?: boolean;
  durationMs?: number;
  issue?: Issue;
  pair?: string;
  practice?: boolean;
  targetMs?: number;
};
