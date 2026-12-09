/**
 * Normalize Kenyan numbers to E.164 (+254…).
 * Keep in step with src/app/core/utils/phone.util.ts until both move to the shared data-core package.
 */
export function normalizePhone(phone: string, defaultCountry = '254'): string {
  const p = phone.trim().replace(/\s+/g, '');
  if (!p) return p;
  if (p.startsWith('+')) {
    return dropStrayTrunkZero('+' + p.slice(1).replace(/\D/g, ''), defaultCountry);
  }
  const digits = p.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length >= 10) {
    return `+${defaultCountry}${digits.slice(1)}`;
  }
  if (digits.startsWith(defaultCountry)) {
    return dropStrayTrunkZero(`+${digits}`, defaultCountry);
  }
  if (digits.length === 9) {
    return `+${defaultCountry}${digits}`;
  }
  return `+${digits}`;
}

/** 2540729329428 (country code + local leading 0) becomes +254729329428. */
function dropStrayTrunkZero(e164: string, defaultCountry: string): string {
  const prefix = `+${defaultCountry}`;
  if (!e164.startsWith(prefix)) return e164;
  const rest = e164.slice(prefix.length);
  return rest.length === 10 && rest.startsWith('0') ? `${prefix}${rest.slice(1)}` : e164;
}
