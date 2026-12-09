/**
 * Copies the shared TypeScript (ports, adapters, money rules, models) into functions/src/shared
 * so Firebase deploys it with the functions. Run automatically by `npm --prefix functions run build`.
 * The copies are generated and git-ignored; edit the originals only.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'functions', 'src', 'shared');
rmSync(out, { recursive: true, force: true });

function copyDir(from, to, rewrite) {
  mkdirSync(to, { recursive: true });
  for (const f of readdirSync(from)) {
    if (!f.endsWith('.ts') || f.endsWith('.spec.ts')) continue;
    let text = readFileSync(join(from, f), 'utf8');
    text = rewrite(text);
    writeFileSync(join(to, f), text);
  }
}
const dataCore = (s) => s;
const toCore = (s) => s.replaceAll("'@qbc/data-core'", "'../data-core/index'");

copyDir(join(root, 'packages/data-core/src'), join(out, 'data-core'), dataCore);
copyDir(join(root, 'packages/adapter-firebase/src'), join(out, 'adapter-firebase'), toCore);
copyDir(join(root, 'src/app/core/domain'), join(out, 'domain'), toCore);
copyDir(join(root, 'src/app/core/models'), join(out, 'models'), dataCore);
console.log('shared sources synced to functions/src/shared');
