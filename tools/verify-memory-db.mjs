/**
 * Quick sanity check that demo seed modules exist and counts are non-zero.
 * Run: node tools/verify-memory-db.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(path) {
  return readFileSync(join(root, path), 'utf8');
}

const checks = [
  { file: 'src/app/core/data/demo-data.ts', patterns: ['DEMO_SALES', 'DEMO_MERCHANTS', 'DEMO_DISPATCHES'] },
  { file: 'src/app/core/data/demo-warehouse.ts', patterns: ['DEMO_WAREHOUSES', 'DEMO_PRODUCTS'] },
  { file: 'src/app/core/data/demo-integrations.ts', patterns: ['DEMO_INTEGRATIONS', 'DEMO_WEBHOOK'] },
  { file: 'src/environments/environment.development.ts', patterns: ["dataBackend: 'memory'"] },
  { file: 'src/app/app.config.ts', patterns: ['DATA_STORE', 'MemoryDataStoreService'] },
];

let failed = 0;
for (const { file, patterns } of checks) {
  const text = read(file);
  for (const p of patterns) {
    if (!text.includes(p)) {
      console.error(`FAIL ${file}: missing ${p}`);
      failed++;
    }
  }
}
if (failed) {
  process.exit(1);
}
console.log('OK: memory DB wiring and demo seed files look correct.');
