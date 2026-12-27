import { z } from 'zod';
import type { StudyCard } from '@/platform/contracts/study';
import { shuffled } from '@/shared/utils/random';
export const sessionSchema = z.object({
  direction: z.enum(['front', 'back']),
  filter: z.enum(['all', 'starred', 'unstarred']),
  order: z.array(z.string()),
  current: z.string().optional(),
  flipped: z.boolean(),
});
export type FlashSession = z.infer<typeof sessionSchema>;
export function reconcile(s: FlashSession, cards: StudyCard[]) {
  const ids = cards.map((c) => c.id);
  const known = new Set(ids);
  const order = [
    ...s.order.filter((id) => known.has(id)),
    ...ids.filter((id) => !s.order.includes(id)),
  ];
  const eligible = order.filter((id) => {
    const c = cards.find((x) => x.id === id);
    return s.filter === 'all' || c?.starred === (s.filter === 'starred');
  });
  const current = s.current && eligible.includes(s.current) ? s.current : eligible[0];
  return { order, eligible, current, flipped: current === s.current ? s.flipped : false };
}
export function initial(cards: StudyCard[]): FlashSession {
  return {
    direction: 'front',
    filter: 'all',
    order: cards.map((c) => c.id),
    current: cards[0]?.id,
    flipped: false,
  };
}
export function move(s: FlashSession, cards: StudyCard[], delta: number): FlashSession {
  const { order, eligible, current } = reconcile(s, cards);
  const n = eligible.length;
  return {
    ...s,
    order,
    current: n ? eligible[(eligible.indexOf(current!) + delta + n) % n] : undefined,
    flipped: false,
  };
}
export function shuffle(s: FlashSession, cards: StudyCard[]): FlashSession {
  const order = shuffled(cards.map((c) => c.id));
  return { ...s, order, current: undefined, flipped: false };
}
