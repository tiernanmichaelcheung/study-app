import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, dirname, extname } from 'node:path';
import ts from 'typescript';
const root = resolve('src');
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
const errors = [];
const sourceFiles = walk(root).filter((p) => /\.[tj]sx?$/.test(p));
function layer(path) {
  const parts = relative(root, path).replaceAll('\\', '/').split('/');
  return parts[0] === 'modules' ? ['modules', parts[1]] : [parts[0]];
}
for (const path of sourceFiles) {
  const from = layer(path);
  const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  function check(spec) {
    if (!spec.startsWith('.') && !spec.startsWith('@/')) return;
    const target = spec.startsWith('@/')
      ? resolve(root, spec.slice(2))
      : resolve(dirname(path), spec);
    const to = layer(target);
    if (
      (from[0] === 'modules' &&
        (to[0] === 'app' || to[0] === 'pages' || (to[0] === 'modules' && to[1] !== from[1]))) ||
      (['shared', 'platform'].includes(from[0]) && ['modules', 'app', 'pages'].includes(to[0])) ||
      (from[0] === 'platform' &&
        to[0] === 'shared' &&
        !relative(root, path).replaceAll('\\', '/').startsWith('platform/updates/'))
    ) {
      errors.push(relative(root, path) + ' → ' + spec);
    }
  }
  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    )
      check(node.moduleSpecifier.text);
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    )
      check(node.arguments[0].text);
    ts.forEachChild(node, visit);
  }
  visit(file);
}
const moduleDir = join(root, 'modules');
for (const entry of readdirSync(moduleDir, { withFileTypes: true })) {
  if (
    entry.isDirectory() &&
    (!existsSync(join(moduleDir, entry.name, 'manifest.ts')) ||
      !existsSync(join(moduleDir, entry.name, 'entry.tsx')) ||
      !walk(join(moduleDir, entry.name)).some(
        (p) => extname(p) === '.ts' && p.endsWith('.test.ts'),
      ))
  )
    errors.push('Module requires manifest, entry and at least one .test.ts: ' + entry.name);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('Module boundaries passed.');
