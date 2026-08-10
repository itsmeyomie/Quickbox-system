/**
 * End-to-end readiness checks (no browser): routes, demo data, assets, builds.
 * Run: node tools/verify-system-e2e.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function read(path) {
  return readFileSync(join(root, path), 'utf8');
}

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  return 1;
}

let errors = 0;
const log = (ok, msg) => (ok ? console.log(`OK: ${msg}`) : (errors += fail(msg)));

// --- Static wiring ---
const envDev = read('src/environments/environment.development.ts');
log(envDev.includes("dataBackend: 'memory'"), 'development uses memory backend');
log(envDev.includes('useDemoMode: true'), 'development demo auth enabled');

const routes = read('src/app/app.routes.ts');
const requiredRoutes = [
  'login',
  'shop',
  'customer',
  'track/:token',
  'admin/dashboard',
  'merchant',
  "path: 'inbox'",
  'manager',
  'warehouse/products',
  'integrations',
];
for (const r of requiredRoutes) {
  log(routes.includes(r), `route registered: ${r}`);
}

const brand = read('src/app/core/brand.constants.ts');
log(brand.includes('/assets/img/logo/logo.png'), 'official logo path');
log(existsSync(join(root, 'public/assets/img/logo/logo.png')), 'logo file on disk');

const demo = read('src/app/core/data/demo-data.ts');
log(demo.includes('customer@quickbox.test'), 'customer demo account');
log(demo.includes('DEMO_PASSWORD'), 'demo password constant');

const warehouse = read('src/app/core/data/demo-warehouse.ts');
log(warehouse.includes('unitPrice:'), 'warehouse products priced for shop');

// --- Feature modules present ---
const features = [
  'src/app/features/shop/shop-checkout.component.ts',
  'src/app/features/customer/customer-orders.component.ts',
  'src/app/features/tracking/tracking-page.component.ts',
  'src/app/shared/mpesa-stk-panel.component.ts',
  'functions/src/mpesa/mpesa-routes.ts',
  'docs/MPESA-INTEGRATION.md',
];
for (const f of features) {
  log(existsSync(join(root, f)), `file exists: ${f}`);
}

// --- Functions TypeScript ---
console.log('\nBuilding Cloud Functions...');
const fn = spawnSync('npm', ['--prefix', 'functions', 'run', 'build'], {
  cwd: root,
  shell: true,
  stdio: 'inherit',
});
log(fn.status === 0, 'functions tsc build');

// --- Angular production build ---
console.log('\nBuilding Angular (production)...');
const ng = spawnSync('npx', ['ng', 'build', '--configuration=production'], {
  cwd: root,
  shell: true,
  stdio: 'inherit',
});
log(ng.status === 0, 'angular production build');

if (errors) {
  console.error(`\n${errors} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll system readiness checks passed.');
