import { fsrs, createEmptyCard, Rating, type Card } from 'ts-fsrs';
export { Rating };
export type { Card };
const engine = fsrs();
export const fresh = () => createEmptyCard();
export function review(
  card: Card,
  rating: Rating.Again | Rating.Hard | Rating.Good | Rating.Easy,
  now = new Date(),
) {
  return engine.repeat(card, now)[rating].card;
}
export function restore(c: Card): Card {
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined };
}
export function queue<T extends { id: string }>(
  items: T[],
  cards: Record<string, Card>,
  newLimit: number,
  oldLimit: number,
  now = new Date(),
) {
  return [
    ...items
      .filter((x) => cards[x.id] && new Date(cards[x.id].due) <= now)
      .sort((a, b) => +new Date(cards[a.id].due) - +new Date(cards[b.id].due))
      .slice(0, oldLimit),
    ...items.filter((x) => !cards[x.id]).slice(0, newLimit),
  ];
}
/** Read-only estimate. A new card has no review history to estimate from. */
export function recall(card?: Card, now = new Date()) {
  if (!card?.last_review || card.reps < 1 || card.stability <= 0) return null;
  const value = engine.get_retrievability(restore(card), now, false);
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : null;
}
