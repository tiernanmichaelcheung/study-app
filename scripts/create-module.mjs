import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const id = process.argv[2];
if (!id || !/^[a-z][a-z0-9-]*$/.test(id)) throw new Error('Usage: pnpm create-module my-module');
const root = join('src', 'modules', id);
if (existsSync(root)) throw new Error('Module already exists.');
for (const dir of ['', 'components', 'engine', 'tests'])
  mkdirSync(join(root, dir), { recursive: true });
const name = id
  .split('-')
  .map((s) => s[0].toUpperCase() + s.slice(1))
  .join(' ');
writeFileSync(
  join(root, 'manifest.ts'),
  `import type { LearningModule } from '@/platform/contracts/module';
export default {
  id: '${id}', name: '${name}', description: 'Describe this module.', icon: 'boxes', apiVersion: 1,
  load: () => import('./entry'),
} satisfies LearningModule;\n`,
);
writeFileSync(
  join(root, 'entry.tsx'),
  `import { Heading } from '@/shared/components/Common';
export default function Entry() {
  return <><Heading title="${name}" back="/" /><div className="panel">Implement your module here.</div></>;
}\n`,
);
writeFileSync(join(root, 'engine', 'logic.ts'), `export function moduleId() { return '${id}'; }\n`);
writeFileSync(
  join(root, 'tests', 'module.test.ts'),
  `import { expect, test } from 'vitest';
import { moduleId } from '../engine/logic';
test('module identity', () => expect(moduleId()).toBe('${id}'));\n`,
);
writeFileSync(
  join(root, 'README.md'),
  `# ${name}\n\nImplement isolated logic, module tests, and scoped theme overrides in manifest.ts. See docs/MODULE_GUIDE.md.\n`,
);
console.log('Created ' + root + '. It will be discovered automatically.');
