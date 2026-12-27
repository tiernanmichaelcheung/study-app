import { z } from 'zod';
import {
  sideSchema,
  sides,
  type Card,
  type CardSide,
  type StudyCard,
  type Direction,
  type Filter,
} from '@/platform/contracts/study';
import { shuffled } from '@/shared/utils/random';
export type QuestionType = 'choice' | 'written' | 'boolean';
export interface TestConfig {
  filter: Filter;
  direction: Direction | 'mixed';
  count: number | 'all';
  types: QuestionType[];
  shuffle: boolean;
  instant: boolean;
}
export const defaultConfig: TestConfig = {
  filter: 'all',
  direction: 'front',
  count: 25,
  types: ['choice', 'written'],
  shuffle: true,
  instant: false,
};
export const questionSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  direction: z.enum(['front', 'back']),
  type: z.enum(['choice', 'written', 'boolean']),
  prompt: sideSchema,
  answer: sideSchema,
  options: z.array(sideSchema).optional(),
  correctIndex: z.number().int().optional(),
  proposed: sideSchema.optional(),
  truth: z.boolean().optional(),
});
export type Question = z.infer<typeof questionSchema>;
export const responseSchema = z.union([z.string(), z.number(), z.boolean()]);
export type Response = z.infer<typeof responseSchema>;
export const answerSchema = z.object({
  questionId: z.string(),
  value: responseSchema,
  correct: z.boolean(),
});
export type Answer = z.infer<typeof answerSchema>;
export const snapshotSchema = z.object({
  id: z.string(),
  questions: z.array(questionSchema).min(1),
  answers: z.array(answerSchema),
  instant: z.boolean(),
  media: z.record(z.string(), z.string()),
});
export type TestSnapshot = z.infer<typeof snapshotSchema>;
export function normalize(s: string) {
  return s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US');
}
function accepted(s: CardSide) {
  return Array.from(
    new Set(
      [s.text, ...(s.acceptedAnswers || [])]
        .filter((x): x is string => Boolean(x?.trim()))
        .map(normalize),
    ),
  );
}
function key(s: CardSide) {
  return JSON.stringify([normalize(s.text || ''), [...(s.media || [])].sort()]);
}
function overlaps(a: CardSide, b: CardSide) {
  return key(a) === key(b) || accepted(a).some((x) => accepted(b).includes(x));
}
export function evaluate(q: Question, response: Response): boolean {
  if (q.type === 'written')
    return typeof response === 'string' && accepted(q.answer).includes(normalize(response));
  if (q.type === 'choice') return response === q.correctIndex;
  return response === q.truth;
}
export function makeQuestions(
  cards: StudyCard[],
  config: TestConfig,
  random = Math.random,
): Question[] {
  const selected = cards.filter(
    (c) => config.filter === 'all' || c.starred === (config.filter === 'starred'),
  );
  const ordered = config.shuffle ? shuffled(selected, random) : selected;
  const result: Question[] = [];
  // Compute candidates once per direction; duplicate prompts with conflicting answers are skipped.
  const directionData = new Map<Direction, { card: Card; prompt: CardSide; answer: CardSide }[]>();
  for (const direction of ['front', 'back'] as const)
    directionData.set(
      direction,
      cards.map((card) => {
        const [prompt, answer] = sides(card, direction);
        return { card, prompt, answer };
      }),
    );
  for (const card of ordered) {
    if (result.length === (config.count === 'all' ? Infinity : config.count)) break;
    const directions: Direction[] =
      config.direction === 'mixed'
        ? shuffled(['front', 'back'] as Direction[], random)
        : [config.direction];
    for (const direction of directions) {
      const [prompt, answer] = sides(card, direction);
      const pool = directionData.get(direction)!;
      if (
        pool.some(
          (p) => p.card.id !== card.id && overlaps(p.prompt, prompt) && !overlaps(p.answer, answer),
        )
      )
        continue;
      const wrong: CardSide[] = [];
      for (const p of shuffled(pool, random)) {
        if (!overlaps(p.answer, answer) && !wrong.some((w) => overlaps(w, p.answer)))
          wrong.push(p.answer);
        if (wrong.length === 3) break;
      }
      const valid = config.types.filter((type) =>
        type === 'written'
          ? accepted(answer).length > 0 &&
            !(answer.media?.length && !answer.text?.trim() && !answer.acceptedAnswers?.length)
          : wrong.length > 0,
      );
      if (!valid.length) continue;
      const type = valid[Math.floor(random() * valid.length)];
      const q: Question = {
        id: card.id + ':' + direction,
        cardId: card.id,
        prompt,
        answer,
        direction,
        type,
      };
      if (type === 'choice') {
        const options = shuffled(
          [{ side: answer, correct: true }, ...wrong.map((side) => ({ side, correct: false }))],
          random,
        );
        q.options = options.map((x) => x.side);
        q.correctIndex = options.findIndex((x) => x.correct);
      } else if (type === 'boolean') {
        q.truth = random() < 0.5;
        q.proposed = q.truth ? answer : wrong[Math.floor(random() * wrong.length)];
      }
      result.push(q);
      break;
    }
  }
  return result;
}
