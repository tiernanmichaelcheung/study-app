import type { LearningModule } from '@/platform/contracts/module';
export default {
  id: 'tests',
  name: 'Tests',
  description: 'Multiple choice, typed answers and true or false.',
  icon: 'clipboard-list',
  apiVersion: 1,
  load: () => import('./entry'),
} satisfies LearningModule;
