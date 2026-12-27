import type { LearningModule } from '@/platform/contracts/module';
const manifests = import.meta.glob<{ default: LearningModule }>('../modules/*/manifest.ts', {
  eager: true,
});
export const modules = Object.values(manifests)
  .map((m) => m.default)
  .sort((a, b) => a.name.localeCompare(b.name));
const ids = new Set<string>();
for (const module of modules) {
  if (!/^[a-z][a-z0-9-]*$/.test(module.id) || module.apiVersion !== 1 || ids.has(module.id))
    throw new Error('Invalid or duplicate module: ' + module.id);
  ids.add(module.id);
}
