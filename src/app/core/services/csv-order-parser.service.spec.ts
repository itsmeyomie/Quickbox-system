import { CsvOrderParserService, slashDateToIso } from './csv-order-parser.service';

/**
 * Regression tests for F-18 (dates), F-19 (phones, see phone.util.spec.ts) and F-20 (prices).
 * The fixture copies the column layout of a real merchant export (docs/GLOBE TROVE X QUICKBOX - MAY 2026.csv)
 * with made-up names, numbers, and links. Never put real customer data in tests.
 */
const REAL_LAYOUT_HEADER =
  'DATE,ORDER ID,CLIENT NAME,ADDRESS ,CITY,PHONE NO.,PHONE NO.2,PRODUCT NAME,LINK,COD AMOUNT ,QUANTITY ,STATUS,DELIVERY DATE,SPECIAL INSTRUCTIONS ,AGENT ,,';

describe('CsvOrderParserService', () => {
  const parser = new CsvOrderParserService();

  describe('slashDateToIso', () => {
    it('reads a first number above 12 as the day (day/month)', () => {
      expect(slashDateToIso(15, 5, '2026')).toBe('2026-05-15');
      expect(slashDateToIso(31, 12, '2026')).toBe('2026-12-31');
    });

    it('reads a second number above 12 as the day (month/day)', () => {
      expect(slashDateToIso(5, 15, '2026')).toBe('2026-05-15');
    });

    it('reads an ambiguous date as day/month (Kenyan default)', () => {
      expect(slashDateToIso(9, 5, '2026')).toBe('2026-05-09');
      expect(slashDateToIso(4, 5, '2026')).toBe('2026-05-04');
    });

    it('rejects impossible dates', () => {
      expect(slashDateToIso(31, 4, '2026')).toBeUndefined(); // 31 April
      expect(slashDateToIso(30, 2, '2026')).toBeUndefined();
      expect(slashDateToIso(13, 14, '2026')).toBeUndefined();
    });
  });

  describe('merchant file layout', () => {
    const csv = [
      REAL_LAYOUT_HEADER,
      '2026.04.30 16:18:22,1000000000001,Test One,"Test Road, Kisumu, Kenya",Kisumu,2540712345678,,OWL RING,https://example.test/p,2700,1,pending ,09/05/2026,call back,,,',
      '2026.04.30 19:04:58,1000000000002,Test Two,"Some Town, Kwale, Kenya",Kwale,254712345679,,SPEAKER,https://example.test/p2,3800,2,cancelled,15/05/2026,,,,',
    ].join('\n');

    it('recognises every column of the real layout without errors', () => {
      const { rows, errors } = parser.parse(csv);
      expect(errors).toEqual([]);
      expect(rows.length).toBe(2);
    });

    it('reads day/month delivery dates correctly (F-18)', () => {
      const { rows } = parser.parse(csv);
      expect(rows[0].scheduledDate).toBe('2026-05-09');
      expect(rows[1].scheduledDate).toBe('2026-05-15');
    });

    it('derives the unit price from COD amount and quantity when there is no price column (F-20)', () => {
      const { rows } = parser.parse(csv);
      expect(rows[0].unitPrice).toBe(2700);
      expect(rows[0].quantity * rows[0].unitPrice).toBe(rows[0].codAmount);
      expect(rows[1].unitPrice).toBe(1900); // 3800 / 2
      expect(rows[1].quantity * rows[1].unitPrice).toBe(rows[1].codAmount);
    });

    it('keeps the COD amount, order id, notes, and maps status with trailing spaces', () => {
      const { rows } = parser.parse(csv);
      expect(rows[0].codAmount).toBe(2700);
      expect(rows[0].externalRef).toBe('1000000000001');
      expect(rows[0].notes).toBe('call back');
      expect(rows[0].status).toBe('pending');
      expect(rows[1].status).toBe('cancelled');
    });

    it('keeps commas inside quoted addresses', () => {
      const { rows } = parser.parse(csv);
      expect(rows[0].addressLine1).toBe('Test Road, Kisumu, Kenya');
      expect(rows[0].city).toBe('Kisumu');
    });
  });

  describe('prices', () => {
    const header = 'client name,phone,address,product name,quantity';

    it('does not invent a price for prepaid orders', () => {
      const { rows } = parser.parse(
        `${header},payment method,cod amount\nA,0712345678,Road,Item,1,prepaid,500`
      );
      expect(rows[0].codAmount).toBe(0);
      expect(rows[0].unitPrice).toBe(0);
    });

    it('keeps an explicit unit price', () => {
      const { rows } = parser.parse(`${header},unit price\nA,0712345678,Road,Item,3,100`);
      expect(rows[0].unitPrice).toBe(100);
      expect(rows[0].codAmount).toBe(300);
    });
  });
});
