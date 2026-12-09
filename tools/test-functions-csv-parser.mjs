/**
 * Functions-side CSV parser parity with the Angular app (F-18, F-19, F-20).
 * Fixture mirrors the real merchant export layout with made-up data.
 */
import { parseBulkCsv } from '../functions/lib/bulk/csv-parser.js';
import { normalizePhone } from '../functions/lib/bulk/phone.js';

const header =
  'DATE,ORDER ID,CLIENT NAME,ADDRESS ,CITY,PHONE NO.,PHONE NO.2,PRODUCT NAME,LINK,COD AMOUNT ,QUANTITY ,STATUS,DELIVERY DATE,SPECIAL INSTRUCTIONS ,AGENT ,,';
const csv = [
  header,
  '2026.04.30 16:18:22,1000000000001,Test One,"Test Road, Kisumu, Kenya",Kisumu,2540712345678,,OWL RING,https://example.test/p,2700,1,pending ,09/05/2026,call back,,,',
  '2026.04.30 19:04:58,1000000000002,Test Two,"Some Town, Kwale, Kenya",Kwale,254712345679,,SPEAKER,https://example.test/p2,3800,2,cancelled,15/05/2026,,,,',
].join('\n');

let failed = 0;
function check(label, got, expected) {
  if (got !== expected) {
    console.error(`FAIL ${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(got)}`);
    failed++;
  }
}

const { rows, errors } = parseBulkCsv(csv);
check('no errors', errors.length, 0);
check('row count', rows.length, 2);
check('row1 date (9 May, not 5 Sept)', rows[0].scheduledDate, '2026-05-09');
check('row2 date (15 May)', rows[1].scheduledDate, '2026-05-15');
check('row1 phone stray zero removed', rows[0].customerPhone, '+254712345678');
check('row2 phone', rows[1].customerPhone, '+254712345679');
check('row1 unit price', rows[0].unitPrice, 2700);
check('row2 unit price (3800 / 2)', rows[1].unitPrice, 1900);
check('row1 status', rows[0].status, 'pending');
check('row2 status', rows[1].status, 'cancelled');
check('phone 07', normalizePhone('0712345678'), '+254712345678');
check('phone +254 with stray 0', normalizePhone('+2540712345678'), '+254712345678');

if (failed) process.exit(1);
console.log('OK: functions csv-parser (dates, phones, prices)');
