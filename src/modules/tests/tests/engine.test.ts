import { expect, test } from 'vitest';
import { defaultConfig, evaluate, makeQuestions, normalize } from '../engine/testEngine';
import type { StudyCard } from '@/platform/contracts/study';
const cards: StudyCard[] = [
  {
    id: 'a',
    front: { text: 'HTTPS' },
    back: { text: '443', acceptedAnswers: ['four four three'] },
    starred: true,
  },
  { id: 'b', front: { text: 'SSH' }, back: { text: '22' }, starred: false },
  { id: 'c', front: { text: 'DNS' }, back: { text: '53' }, starred: false },
];
test('normalizes case and whitespace', () =>
  expect(normalize('  United  States ')).toBe('united states'));
test('starred tests use same card identity but all distractors', () => {
  const [q] = makeQuestions(
    cards,
    { ...defaultConfig, filter: 'starred', types: ['choice'] },
    () => 0.2,
  );
  expect(q.cardId).toBe('a');
  expect(q.options).toHaveLength(3);
  expect(evaluate(q, q.correctIndex!)).toBe(true);
});
test('written answer aliases and reverse', () => {
  const [q] = makeQuestions(
    cards,
    { ...defaultConfig, filter: 'starred', types: ['written'] },
    () => 0,
  );
  expect(evaluate(q, 'FOUR  FOUR THREE')).toBe(true);
  expect(evaluate(q, '22')).toBe(false);
  const [reverse] = makeQuestions(
    cards,
    { ...defaultConfig, filter: 'starred', direction: 'back', types: ['written'] },
    () => 0,
  );
  expect(evaluate(reverse, 'https')).toBe(true);
});
test('only compatible types for images and tiny sets', () => {
  const image: StudyCard = {
    id: 'x',
    front: { text: 'Japan' },
    back: { media: ['japan.png'] },
    starred: true,
  };
  expect(makeQuestions([image], defaultConfig)).toEqual([]);
  expect(
    makeQuestions([image], { ...defaultConfig, direction: 'back', types: ['written'] }),
  ).toHaveLength(1);
});
test('ambiguous prompts are skipped', () => {
  const duplicate = { ...cards[0], id: 'd', back: { text: '80' } };
  expect(makeQuestions([cards[0], duplicate], { ...defaultConfig, types: ['written'] })).toEqual(
    [],
  );
});
test('true or false is graded deterministically', () => {
  const [q] = makeQuestions(
    cards,
    { ...defaultConfig, filter: 'starred', types: ['boolean'] },
    () => 0.1,
  );
  expect(evaluate(q, true)).toBe(q.truth);
});
