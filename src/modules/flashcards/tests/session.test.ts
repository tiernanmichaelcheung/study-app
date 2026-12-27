import { expect, test } from 'vitest';
import { initial, reconcile, move, shuffle } from '../engine/session';
import { sides, type StudyCard } from '@/platform/contracts/study';
const cards: StudyCard[] = [
  { id: 'a', front: { text: 'A' }, back: { text: '1' }, starred: false },
  { id: 'b', front: { text: 'B' }, back: { text: '2' }, starred: true },
];
test('reverse does not change identity', () => {
  expect(sides(cards[0], 'back')[0].text).toBe('1');
  expect(cards[0].id).toBe('a');
});
test('star filter and unstar during review', () => {
  const s = { ...initial(cards), filter: 'starred' as const };
  expect(reconcile(s, cards).current).toBe('b');
  expect(
    reconcile(
      s,
      cards.map((c) => ({ ...c, starred: false })),
    ).eligible,
  ).toEqual([]);
});
test('navigation wraps and resets flipped side', () => {
  const s = { ...initial(cards), flipped: true };
  expect(move(s, cards, -1)).toMatchObject({ current: 'b', flipped: false });
});
test('shuffle retains every original id', () =>
  expect(shuffle(initial(cards), cards).order.sort()).toEqual(['a', 'b']));
