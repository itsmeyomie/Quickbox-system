/**
 * Functions sheet-status map parity with Angular app.
 */
import { mapSheetStatusToSaleStatus } from '../functions/lib/bulk/sheet-status-map.js';

const cases = [
  ['Delivered', 'delivered'],
  ['Out for Delivery', 'out_for_delivery'],
  ['', 'pending'],
  ['CANCELLED', 'cancelled'],
];

let failed = 0;
for (const [input, expected] of cases) {
  const got = mapSheetStatusToSaleStatus(input);
  if (got !== expected) {
    console.error(`FAIL ${input}: expected ${expected}, got ${got}`);
    failed++;
  }
}
if (failed) process.exit(1);
console.log('OK: functions sheet-status-map');
