import type { LearningModule } from '@/platform/contracts/module';
export default {
  id: 'flashcards',
  name: 'Flashcards',
  description: 'Flip, shuffle and review cards.',
  icon: 'layers',
  apiVersion: 1,
  load: () => import('./entry'),
} satisfies LearningModule;
