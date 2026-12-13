import ts from 'typescript';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve, relative, dirname } from 'node:path';

const root = existsSync(resolve('backend/apps/api/src/modules'))
  ? resolve('backend/apps/api/src/modules')
  : resolve('apps/api/src/modules');

let failures = 0;

function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const f = resolve(dir, e.name);
    if (e.isDirectory()) {
      walk(f);
    } else if (f.endsWith('.ts')) {
      const [mod, layer] = relative(root, f).split(/[\\/]/);
      const ast = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
      function visit(n) {
        if (
          (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) &&
          n.moduleSpecifier &&
          ts.isStringLiteral(n.moduleSpecifier)
        ) {
          const s = n.moduleSpecifier.text;
          const dest = s.startsWith('.') ? relative(root, resolve(dirname(f), s)).split(/[\\/]/) : [];
          const bad =
            (layer === 'domain' && (!s.startsWith('.') || dest[0] !== mod || dest[1] !== 'domain')) ||
            (layer === 'application' &&
              dest[0] === mod &&
              ['infrastructure', 'presentation'].includes(dest[1])) ||
            (dest.length &&
              dest[0] !== '..' &&
              dest[0] !== mod &&
              mod !== 'index.ts' &&
              dest[1] !== 'index.js');
          if (bad) {
            console.error(f, s);
            failures++;
          }
        }
        ts.forEachChild(n, visit);
      }
      visit(ast);
    }
  }
}

walk(root);
process.exitCode = failures ? 1 : 0;
